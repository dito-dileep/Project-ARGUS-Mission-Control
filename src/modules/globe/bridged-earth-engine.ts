/**
 * BridgedEarthEngine — Earth engine orchestration layer that delegates
 * all rendering to GlobeRendererService → CesiumAdapter.
 *
 * Retires the parallel WebGL2 rendering path for the active viewport.
 * Camera, layers, lighting, selection, and status are orchestrated here
 * and applied through the rendering abstraction exclusively.
 */

import type { EventBus } from '../../core/event-bus';
import type { Logger } from '../../core/logger';
import type { GlobeRendererService } from '../../core/rendering/GlobeRendererService';
import type { ViewState } from '../../core/rendering/RendererInterface';
import { asEventName } from '../../core/ids';
import { EARTH_LAYER_TO_RENDERER } from '../../core/rendering/layer-types';
import type { GlobeLayerId } from '../../core/rendering/layer-types';

import { LayerManager } from './layers/layer-manager';
import { asLayerId } from './types/ids';
import type { LayerId } from './types/ids';

import { LightingService } from './lighting/lighting-service';
import type { LightingSnapshot } from './lighting/lighting-service';

import { SelectionManager } from './selection/selection-manager';
import type { PickHit, Pickable } from './selection/selection-manager';

import { DEFAULT_CAMERA_PRESETS } from './camera/presets';
import type { CameraPreset } from './camera/presets';
import {
  presetToViewState,
  HOME_VIEW,
  FOCUS_EARTH_VIEW,
  storeCameraPreset,
  loadStoredPreset,
} from './camera/camera-bridge';
import type { CameraPresetId } from './types/ids';

import { GlobeStatusPublisher } from './globe-status';
import type { StatusService } from '../../status/types';

import {
  DEFAULT_CONFIGURATION,
  mergeConfiguration,
} from './configuration/defaults';
import type {
  DeepPartial,
  EarthEngineConfiguration,
} from './configuration/defaults';
import type { CameraState, EarthEventMap } from './types/events';
import type { LayerListenerEvent } from './types/layer';
import type { Renderable } from './types/renderable';

import { StubTerrainService } from './terrain/terrain-service';
import type { TerrainService } from './terrain/terrain-service';

export interface BridgedEarthEngineOptions {
  readonly bus: EventBus;
  readonly logger: Logger;
  readonly renderer: GlobeRendererService;
  readonly configuration?: DeepPartial<EarthEngineConfiguration>;
  readonly terrain?: TerrainService;
  readonly status?: StatusService;
}

export interface EarthEngineStats {
  readonly fps: number;
  readonly frameMs: number;
  readonly drawCalls: number;
  readonly enabledLayers: number;
  readonly viewport: { readonly width: number; readonly height: number };
}

export interface BridgedEarthEngine {
  start(): void;
  stop(): void;
  dispose(): void;
  resize(width: number, height: number): void;
  configuration(): EarthEngineConfiguration;
  updateConfiguration(patch: DeepPartial<EarthEngineConfiguration>): void;
  layers(): LayerManager;
  lighting(): LightingService;
  selection(): SelectionManager;
  terrain(): TerrainService;
  on(listener: EarthEngineListener): () => void;
  stats(): EarthEngineStats;
  surfaceId(): string;
  /** Fly to a named camera preset with smooth interpolation. */
  flyToPreset(presetId: CameraPresetId, durationMs?: number): Promise<void>;
  /** Fly to the home / mission control overview. */
  flyHome(durationMs?: number): Promise<void>;
  /** Fly to a closer Earth focus view. */
  focusEarth(durationMs?: number): Promise<void>;
  /** Reset camera to default world view. */
  resetCamera(durationMs?: number): Promise<void>;
  /** Store current camera as a named preset. */
  storePreset(id: string, displayName: string): void;
  /** Load a stored preset and fly to it. */
  loadPreset(id: string, durationMs?: number): Promise<void>;
  /** Reload the globe renderer. */
  reloadGlobe(): Promise<void>;
  /** Register a custom camera preset. */
  registerCameraPreset(preset: CameraPreset): void;
  /** Future object tracking hook — focus camera on a position. */
  focusOnPosition(longitude: number, latitude: number, heightMeters: number, durationMs?: number): Promise<void>;
  registerLayer(descriptor: import('./types/layer').LayerDescriptor): LayerId;
  registerRenderable(layerId: LayerId, renderable: Renderable): void;
  registerPickable(p: Pickable): () => void;
  getStatus(): GlobeStatusPublisher;
  isReady(): boolean;
}

export type EarthEngineListener = (event: EarthEngineEvent) => void;

export type EarthEngineEvent =
  | { readonly kind: 'started' }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'frame'; readonly stats: EarthEngineStats }
  | { readonly kind: 'camera'; readonly state: CameraState }
  | { readonly kind: 'pick'; readonly hit: PickHit | null }
  | { readonly kind: 'hover'; readonly hit: PickHit | null }
  | { readonly kind: 'selection'; readonly hit: PickHit | null }
  | { readonly kind: 'layer'; readonly event: LayerListenerEvent }
  | { readonly kind: 'lighting'; readonly snapshot: LightingSnapshot }
  | { readonly kind: 'error'; readonly where: string; readonly message: string }
  | { readonly kind: 'resized'; readonly width: number; readonly height: number }
  | { readonly kind: 'ready' };

const SURFACE_ID = 'argus.globe.surface';
const DEFAULT_TRANSITION_MS = 1400;

export class BridgedEarthEngineImpl implements BridgedEarthEngine {
  private readonly bus: EventBus;
  private readonly logger: Logger;
  private readonly renderer: GlobeRendererService;
  private readonly layerMgr: LayerManager;
  private readonly lightingSvc: LightingService;
  private readonly selectionMgr: SelectionManager;
  private readonly terrainSvc: TerrainService;
  private readonly statusPublisher: GlobeStatusPublisher;
  private readonly listeners = new Set<EarthEngineListener>();
  private readonly offHandles: Array<() => void> = [];
  private readonly presets = new Map<CameraPresetId, CameraPreset>();
  private config: EarthEngineConfiguration;
  private running = false;
  private lastFrameMs = 16.67;
  private smoothedFps = 60;
  private simulationTimeMs = Date.now();
  private viewportWidth = 0;
  private viewportHeight = 0;

  public constructor(options: BridgedEarthEngineOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.renderer = options.renderer;
    this.config = mergeConfiguration(DEFAULT_CONFIGURATION, options.configuration ?? {});
    this.layerMgr = new LayerManager();
    this.lightingSvc = new LightingService({
      bus: this.bus,
      logger: this.logger,
      ambientColor: this.config.lighting.ambientColor,
      ambientIntensity: this.config.lighting.ambientIntensity,
      sunIntensity: this.config.lighting.sunIntensity,
      ...(this.config.lighting.sunDirectionEcef !== 'realtime'
        ? { fixedSunDirectionEcef: this.config.lighting.sunDirectionEcef }
        : {}),
    });
    this.selectionMgr = new SelectionManager({ bus: this.bus, logger: this.logger });
    this.terrainSvc = options.terrain ?? new StubTerrainService();
    this.statusPublisher = new GlobeStatusPublisher(this.bus, options.status);

    for (const preset of DEFAULT_CAMERA_PRESETS) {
      this.presets.set(preset.id, preset);
    }

    this.bootstrapLayers();
    this.bootstrapRendererBridge();
  }

  public start(): void {
    if (this.running) return;
    this.running = true;

    if (this.renderer.isReady()) {
      this.statusPublisher.setRendererReady();
      this.syncLayersToRenderer();
      this.statusPublisher.setLayersLoaded(this.layerMgr.list().length);
      this.statusPublisher.setEarthReady();
      this.applyLighting();
      this.statusPublisher.setSystemsOnline();
      this.statusPublisher.setDiagnosticsActive();
      this.statusPublisher.setReady();
      this.notify({ kind: 'ready' });
    }

    this.notify({ kind: 'started' });
    this.busPublish('earth:started');
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    this.notify({ kind: 'stopped' });
    this.busPublish('earth:stopped');
  }

  public dispose(): void {
    this.stop();
    for (const off of this.offHandles) off();
    this.offHandles.length = 0;
    this.listeners.clear();
  }

  public resize(width: number, height: number): void {
    this.viewportWidth = width;
    this.viewportHeight = height;
    this.renderer.handleResize(width, height);
    this.notify({ kind: 'resized', width, height });
    this.busPublish('earth:resized', { width, height });
  }

  public configuration(): EarthEngineConfiguration {
    return this.config;
  }

  public updateConfiguration(patch: DeepPartial<EarthEngineConfiguration>): void {
    this.config = mergeConfiguration(this.config, patch);
    this.lightingSvc.setAmbient(this.config.lighting.ambientColor, this.config.lighting.ambientIntensity);
    this.lightingSvc.setSunIntensity(this.config.lighting.sunIntensity);
    if (this.config.lighting.sunDirectionEcef !== 'realtime') {
      this.lightingSvc.setFixedSun(this.config.lighting.sunDirectionEcef);
    } else {
      this.lightingSvc.setFixedSun(undefined);
    }
    this.applyLighting();
    this.syncLayersToRenderer();
  }

  public layers(): LayerManager { return this.layerMgr; }
  public lighting(): LightingService { return this.lightingSvc; }
  public selection(): SelectionManager { return this.selectionMgr; }
  public terrain(): TerrainService { return this.terrainSvc; }
  public surfaceId(): string { return SURFACE_ID; }
  public getStatus(): GlobeStatusPublisher { return this.statusPublisher; }
  public isReady(): boolean { return this.renderer.isReady() && this.running; }

  public on(listener: EarthEngineListener): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  public stats(): EarthEngineStats {
    return {
      fps: this.smoothedFps,
      frameMs: this.lastFrameMs,
      drawCalls: 0,
      enabledLayers: this.layerMgr.ordered(true).length,
      viewport: { width: this.viewportWidth, height: this.viewportHeight },
    };
  }

  public async flyToPreset(presetId: CameraPresetId, durationMs = DEFAULT_TRANSITION_MS): Promise<void> {
    const preset = this.presets.get(presetId);
    if (!preset) return;
    const view = presetToViewState(preset, this.simulationTimeMs);
    await this.renderer.updateView(view, durationMs);
    this.busPublish('earth:camera-transition-finished', presetId as never);
  }

  public async flyHome(durationMs = DEFAULT_TRANSITION_MS): Promise<void> {
    const view: ViewState = { ...HOME_VIEW, currentTime: this.simulationTimeMs };
    await this.renderer.updateView(view, durationMs);
  }

  public async focusEarth(durationMs = DEFAULT_TRANSITION_MS): Promise<void> {
    const view: ViewState = { ...FOCUS_EARTH_VIEW, currentTime: this.simulationTimeMs };
    await this.renderer.updateView(view, durationMs);
  }

  public async resetCamera(durationMs = DEFAULT_TRANSITION_MS): Promise<void> {
    await this.flyToPreset('argus.globe.world' as CameraPresetId, durationMs);
  }

  public storePreset(id: string, displayName: string): void {
    const camera = this.renderer.getCameraInfo();
    if (!camera) return;
    const view: ViewState = {
      currentTime: this.simulationTimeMs,
      cameraPosition: [camera.longitude, camera.latitude, camera.height],
      fieldOfView: 60,
    };
    storeCameraPreset(id, displayName, view);
  }

  public async loadPreset(id: string, durationMs = DEFAULT_TRANSITION_MS): Promise<void> {
    const stored = loadStoredPreset(id);
    if (!stored) return;
    await this.renderer.updateView(stored.viewState, durationMs);
  }

  public async reloadGlobe(): Promise<void> {
    await this.renderer.reload();
    this.syncLayersToRenderer();
    this.applyLighting();
  }

  public registerCameraPreset(preset: CameraPreset): void {
    this.presets.set(preset.id, preset);
  }

  public async focusOnPosition(
    longitude: number,
    latitude: number,
    heightMeters: number,
    durationMs = DEFAULT_TRANSITION_MS,
  ): Promise<void> {
    const view: ViewState = {
      currentTime: this.simulationTimeMs,
      cameraPosition: [longitude, latitude, heightMeters],
      cameraTarget: [longitude, latitude, 0],
      fieldOfView: 60,
    };
    await this.renderer.updateView(view, durationMs);
  }

  public registerLayer(descriptor: import('./types/layer').LayerDescriptor): LayerId {
    return this.layerMgr.register(descriptor).descriptor.id;
  }

  public registerRenderable(layerId: LayerId, renderable: Renderable): void {
    this.layerMgr.attach(layerId, renderable);
  }

  public registerPickable(p: Pickable): () => void {
    return this.selectionMgr.registerPickable(p);
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private bootstrapLayers(): void {
    const defaults: ReadonlyArray<{ id: string; displayName: string; kind: import('./types/layer').LayerKind; order: number; defaultEnabled?: boolean }> = [
      { id: 'earth-surface', displayName: 'Earth Surface', kind: 'earth-surface', order: 0 },
      { id: 'terrain', displayName: 'Terrain', kind: 'terrain', order: 1 },
      { id: 'atmosphere', displayName: 'Atmosphere', kind: 'atmosphere', order: 10 },
      { id: 'grid', displayName: 'Grid', kind: 'grid', order: 15 },
      { id: 'clouds', displayName: 'Clouds', kind: 'clouds', order: 20 },
      { id: 'satellites', displayName: 'Satellites', kind: 'satellite', order: 200, defaultEnabled: false },
      { id: 'aircraft', displayName: 'Aircraft', kind: 'aircraft', order: 210, defaultEnabled: false },
      { id: 'ships', displayName: 'Ships', kind: 'ship', order: 220, defaultEnabled: false },
      { id: 'weather', displayName: 'Weather', kind: 'weather', order: 230, defaultEnabled: false },
      { id: 'sensors', displayName: 'Sensors', kind: 'sensor', order: 240, defaultEnabled: false },
      { id: 'ground-stations', displayName: 'Ground Stations', kind: 'ground-station', order: 245, defaultEnabled: false },
      { id: 'routes', displayName: 'Mission Routes', kind: 'route', order: 250, defaultEnabled: false },
      { id: 'heatmaps', displayName: 'Heatmaps', kind: 'heatmap', order: 260, defaultEnabled: false },
      { id: 'coverage', displayName: 'Coverage', kind: 'coverage', order: 265, defaultEnabled: false },
      { id: 'labels', displayName: 'Labels', kind: 'labels', order: 300, defaultEnabled: false },
      { id: 'selection', displayName: 'Selection Highlight', kind: 'selection', order: 400 },
      { id: 'debug', displayName: 'Debug', kind: 'debug', order: 500, defaultEnabled: false },
      { id: 'diagnostics', displayName: 'Diagnostics', kind: 'diagnostics', order: 600, defaultEnabled: false },
    ];
    const startup = new Set(this.config.startupLayers);
    for (const d of defaults) {
      const enabled = d.defaultEnabled !== undefined
        ? d.defaultEnabled
        : startup.has(d.id);
      this.layerMgr.register({
        id: asLayerId(d.id),
        displayName: d.displayName,
        kind: d.kind,
        order: d.order,
        defaultEnabled: enabled,
      });
    }
    // Grid enabled if in startup or explicitly requested.
    if (this.config.startupLayers.includes('grid' as never)) {
      this.layerMgr.setEnabled(asLayerId('grid'), true);
    }
  }

  private bootstrapRendererBridge(): void {
    // Layer events → renderer.
    const layerSub = this.layerMgr.on((event) => {
      this.notify({ kind: 'layer', event });
      if (event.kind === 'enabled' || event.kind === 'disabled') {
        this.syncLayerToRenderer(event.id);
        if (event.kind === 'enabled') this.busPublish('earth:layer-enabled', event.id as never);
        else this.busPublish('earth:layer-disabled', event.id as never);
      } else if (event.kind === 'reordered') {
        this.busPublish('earth:layer-order-changed', event.order as never);
      }
    });
    this.offHandles.push(layerSub);

    // Lighting → renderer.
    const lightingSub = this.lightingSvc.onChange((snapshot) => {
      this.notify({ kind: 'lighting', snapshot });
      this.applyLighting();
    });
    this.offHandles.push(lightingSub);

    // Selection bridge.
    this.renderer.setSelectionCallbacks({
      onPick: (result) => {
        if (!result) {
          this.selectionMgr.setSelected(null);
          this.notify({ kind: 'pick', hit: null });
          this.notify({ kind: 'selection', hit: null });
          return;
        }
        this.notify({ kind: 'pick', hit: this.pickResultToHit(result) });
        if (result.objectId) {
          this.selectionMgr.setSelected(result.objectId as never);
        }
      },
      onHover: (result) => {
        this.notify({ kind: 'hover', hit: result ? this.pickResultToHit(result) : null });
        if (result?.objectId) {
          this.selectionMgr.setHover(result.objectId as never);
        } else {
          this.selectionMgr.setHover(null);
        }
      },
      onFocus: (objectId) => {
        this.renderer.setHighlightedObject(objectId);
      },
    });

    const pickOff = this.renderer.onPick((result) => {
      this.notify({ kind: 'pick', hit: result ? this.pickResultToHit(result) : null });
    });
    this.offHandles.push(pickOff);

    const hoverOff = this.renderer.onHover((result) => {
      this.notify({ kind: 'hover', hit: result ? this.pickResultToHit(result) : null });
    });
    this.offHandles.push(hoverOff);

    // Camera telemetry polling.
    let lastCameraKey = '';
    const cameraTimer = globalThis.setInterval(() => {
      if (!this.running || !this.renderer.isReady()) return;
      const camera = this.renderer.getCameraInfo();
      if (!camera) return;
      const key = `${camera.latitude},${camera.longitude},${camera.height}`;
      if (key === lastCameraKey) return;
      lastCameraKey = key;
      const state: CameraState = {
        positionEcef: [0, 0, 0],
        orientation: [0, 0, 0, 1],
        fovYRadians: Math.PI / 4,
        nearMeters: 100,
        farMeters: 50_000_000,
        targetEcef: [0, 0, 0],
      };
      this.notify({ kind: 'camera', state });
      this.busPublish('earth:camera-changed', state);
    }, 100);
    this.offHandles.push(() => globalThis.clearInterval(cameraTimer));

    // Metrics polling for frame stats.
    const metricsTimer = globalThis.setInterval(() => {
      if (!this.running) return;
      void this.renderer.getPerformanceMetrics().then((m) => {
        this.lastFrameMs = m.frameTimeMs;
        this.smoothedFps = this.smoothedFps * 0.9 + m.fps * 0.1;
        this.notify({ kind: 'frame', stats: this.stats() });
        this.busPublish('earth:frame-rendered', m.frameTimeMs as never);
      }).catch(() => { /* renderer not ready */ });
    }, 500);
    this.offHandles.push(() => globalThis.clearInterval(metricsTimer));

    // CHRONOS simulation time bridge.
    const simSub = this.bus.subscribe(
      asEventName('orbit:simulation:time-changed'),
      ((event: { newTime: number }) => {
        this.simulationTimeMs = event.newTime;
        this.lightingSvc.setUtcSeconds(event.newTime / 1000);
        this.statusPublisher.setSimulationConnected(true);
      }) as never,
    );
    this.offHandles.push(() => this.bus.unsubscribe(simSub));

    const simStartSub = this.bus.subscribe(
      asEventName('orbit:simulation:started'),
      (() => {
        this.statusPublisher.setSimulationConnected(true);
      }) as never,
    );
    this.offHandles.push(() => this.bus.unsubscribe(simStartSub));
  }

  private syncLayersToRenderer(): void {
    for (const layer of this.layerMgr.list()) {
      this.syncLayerToRenderer(layer.descriptor.id);
    }
  }

  private syncLayerToRenderer(earthLayerId: LayerId): void {
    const layer = this.layerMgr.get(earthLayerId);
    if (!layer) return;

    const rendererLayerId = this.resolveRendererLayer(earthLayerId);
    if (!rendererLayerId) return;

    this.renderer.setLayerEnabled(rendererLayerId, layer.enabled);
  }

  private resolveRendererLayer(earthLayerId: LayerId): GlobeLayerId | undefined {
    return EARTH_LAYER_TO_RENDERER[earthLayerId];
  }

  private applyLighting(): void {
    const snap = this.lightingSvc.snapshot();
    this.renderer.setLighting({
      utcSeconds: snap.utcSeconds,
      ambientIntensity: snap.ambientIntensity,
      sunIntensity: snap.sunIntensity,
      ...(this.config.lighting.sunDirectionEcef !== 'realtime'
        ? { sunDirectionEcef: snap.sunDirectionEcef }
        : {}),
    });
  }

  private pickResultToHit(result: import('../../core/rendering/layer-types').PickResult): PickHit {
    return {
      renderableId: (result.objectId ?? 'argus.globe.surface') as never,
      layerId: asLayerId('earth-surface'),
      tNear: 0,
      hitPointEcef: [0, 0, 0],
      hitGeodetic: {
        latitudeRadians: (result.latitude * Math.PI) / 180,
        longitudeRadians: (result.longitude * Math.PI) / 180,
        heightMeters: result.height,
      },
      timestamp: Date.now(),
    };
  }

  private notify(event: EarthEngineEvent): void {
    for (const l of Array.from(this.listeners)) {
      try { l(event); } catch (cause) {
        this.logger.warning(`BridgedEarthEngine listener threw: ${String(cause)}`);
      }
    }
  }

  private busPublish<K extends keyof EarthEventMap & string>(
    name: K,
    ...args: EarthEventMap[K]
  ): void {
    try {
      (this.bus as unknown as { publish: (n: string, ...a: unknown[]) => void }).publish(name, ...args);
    } catch (cause) {
      this.logger.warning(`Earth bus publish failed (${name}): ${String(cause)}`);
    }
  }
}

export function createBridgedEarthEngine(options: BridgedEarthEngineOptions): BridgedEarthEngineImpl {
  return new BridgedEarthEngineImpl(options);
}

// Re-export as EarthEngine-compatible type alias for the plugin.
export type { BridgedEarthEngine as EarthEngine };

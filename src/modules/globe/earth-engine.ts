/**
 * EarthEngine — the public service the plugin publishes.
 *
 * Responsibilities:
 *   - own the camera, layer manager, lighting service, input manager,
 *     selection manager, and renderer
 *   - drive the frame scheduler
 *   - aggregate draw calls from every layer's renderables
 *   - expose a small public surface for modules (satellites, aircraft,
 *     ships, weather) to register layers / renderables / commands
 *   - handle resize, dispose, and graceful error reporting
 *
 * The engine is renderer-agnostic at the *service* level (the
 * `EarthEngine` interface), but the default backend is WebGL2 via
 * `WebGL2Renderer`. Future phases can swap in a WebGPU backend
 * without changing the service contract.
 */

import type { EventBus } from '../../core/event-bus';
import type { Logger } from '../../core/logger';
import { Store } from '../../core/state/store';
import type { Store as StoreType } from '../../core/state/store';

import { CameraController } from './camera/camera-controller';
import type { CameraPreset } from './camera/presets';

import { LayerManager } from './layers/layer-manager';
import { asLayerId } from './types/ids';
import type { LayerId } from './types/ids';
import type { LayerListenerEvent } from './types/layer';

import { LightingService } from './lighting/lighting-service';
import type { LightingSnapshot } from './lighting/lighting-service';

import { InputManager } from './input/input-manager';
import type { InputIntent } from './input/input-manager';

import { SelectionManager } from './selection/selection-manager';
import type { PickHit, Pickable, SelectionListener } from './selection/selection-manager';
import { rayFromCamera } from './selection/ray';
import type { Vec3 } from './math/vec3';

import { WebGL2Renderer } from './rendering/webgl2-renderer';
import type { DrawCall } from './rendering/webgl2-renderer';

import { sphereMesh } from './rendering/mesh-generators';
import { AtmosphereRenderable } from './atmosphere/atmosphere';
import { SurfaceRenderable, StubTerrainService } from './terrain/terrain-service';
import type { TerrainService } from './terrain/terrain-service';

import { FrameScheduler } from './utilities/frame-scheduler';
import type { FrameEvent } from './utilities/frame-scheduler';

import { identity } from './math/mat4';
import {
  DEFAULT_CONFIGURATION,
  mergeConfiguration,
} from './configuration/defaults';
import type {
  CameraDefaults,
  DeepPartial,
  EarthEngineConfiguration,
} from './configuration/defaults';
import { WGS84_A, WGS84_C } from './geo/wgs84';
import type { CameraState, EarthEventMap } from './types/events';
import type { Renderable, RenderContext } from './types/renderable';

export interface EarthEngineOptions {
  readonly bus: EventBus;
  readonly logger: Logger;
  readonly canvas: HTMLCanvasElement;
  readonly configuration?: DeepPartial<EarthEngineConfiguration>;
  /** Optional terrain service (Phase E1 ships a stub). */
  readonly terrain?: TerrainService;
}

export interface EarthEngineStats {
  readonly fps: number;
  readonly frameMs: number;
  readonly drawCalls: number;
  readonly enabledLayers: number;
  readonly viewport: { readonly width: number; readonly height: number };
}

export interface EarthEngine {
  /** Boot the engine — schedules frames, binds inputs. */
  start(): void;
  /** Stop the engine — unbind inputs, stop frames. */
  stop(): void;
  /** Dispose all GPU resources. */
  dispose(): void;
  /** Resize handler — call when the canvas changes size. */
  resize(): void;
  /** Read-only access to the configuration snapshot. */
  configuration(): EarthEngineConfiguration;
  /** Update configuration. Triggers re-render and an event. */
  updateConfiguration(patch: DeepPartial<EarthEngineConfiguration>): void;
  /** Read-only access to the camera controller. */
  camera(): CameraController;
  /** Read-only access to the layer manager. */
  layers(): LayerManager;
  /** Read-only access to the lighting service. */
  lighting(): LightingService;
  /** Read-only access to the selection manager. */
  selection(): SelectionManager;
  /** Read-only access to the terrain service. */
  terrain(): TerrainService;
  /** Read-only access to the renderer (advanced). */
  renderer(): WebGL2Renderer;
  /** Subscribe to engine-internal events. */
  on(listener: EarthEngineListener): () => void;
  /** Stats — frame time, draw count, etc. */
  stats(): EarthEngineStats;
  /** Get the React surface provider (used by <GlobeView>). */
  surfaceId(): string;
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
  | { readonly kind: 'resized'; readonly width: number; readonly height: number };

const SURFACE_ID = 'argus.globe.surface';

export class EarthEngineImpl implements EarthEngine {
  private readonly bus: EventBus;
  private readonly logger: Logger;
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2Renderer;
  private readonly cameraCtrl: CameraController;
  private readonly layerMgr: LayerManager;
  private readonly lightingSvc: LightingService;
  private readonly input: InputManager;
  private readonly selectionMgr: SelectionManager;
  private readonly scheduler: FrameScheduler;
  private readonly configStore: StoreType<EarthEngineConfiguration>;
  private readonly terrainSvc: TerrainService;
  private readonly listeners = new Set<EarthEngineListener>();
  private readonly offHandles: Array<() => void> = [];
  private config: EarthEngineConfiguration;
  private running = false;
  private lastFrameMs = 0;
  private smoothedFps = 60;
  private drawCallCount = 0;

  public constructor(options: EarthEngineOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.canvas = options.canvas;
    this.config = mergeConfiguration(DEFAULT_CONFIGURATION, options.configuration ?? {});
    this.configStore = new Store<EarthEngineConfiguration>(this.config);
    this.gl = new WebGL2Renderer(this.canvas);
    this.cameraCtrl = new CameraController(this.configFromCamera(this.config.camera));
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
    this.input = new InputManager({ target: this.canvas });
    this.selectionMgr = new SelectionManager({ bus: this.bus, logger: this.logger });
    this.scheduler = new FrameScheduler();
    this.terrainSvc = options.terrain ?? new StubTerrainService();

    this.bootstrapLayers();
    this.bootstrapRenderables();
    this.bootstrapSubscriptions();
  }

  // --------------------------------------------------------------------------
  // Lifecycle
  // --------------------------------------------------------------------------

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.input.bind();
    this.scheduler.start();
    this.notify({ kind: 'started' });
    this.busPublish('earth:started');
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    this.input.unbind();
    this.scheduler.stop();
    this.notify({ kind: 'stopped' });
    this.busPublish('earth:stopped');
  }

  public dispose(): void {
    this.stop();
    for (const off of this.offHandles) off();
    this.offHandles.length = 0;
    this.listeners.clear();
    this.gl.dispose();
    this.scheduler.stop();
  }

  public resize(): void {
    this.gl.resize();
    const rect = this.canvas.getBoundingClientRect();
    this.notify({ kind: 'resized', width: rect.width, height: rect.height });
    this.busPublish('earth:resized', { width: rect.width, height: rect.height });
  }

  // --------------------------------------------------------------------------
  // Configuration
  // --------------------------------------------------------------------------

  public configuration(): EarthEngineConfiguration {
    return this.config;
  }

  public updateConfiguration(patch: DeepPartial<EarthEngineConfiguration>): void {
    this.config = mergeConfiguration(this.config, patch);
    this.configStore.set(this.config);
    // Apply camera defaults — caller may have moved the camera; do not stomp.
    void this.configFromCamera(this.config.camera);
    // Apply atmosphere/lighting.
    this.lightingSvc.setAmbient(this.config.lighting.ambientColor, this.config.lighting.ambientIntensity);
    this.lightingSvc.setSunIntensity(this.config.lighting.sunIntensity);
    if (this.config.lighting.sunDirectionEcef !== 'realtime') {
      this.lightingSvc.setFixedSun(this.config.lighting.sunDirectionEcef);
    } else {
      this.lightingSvc.setFixedSun(undefined);
    }
  }

  // --------------------------------------------------------------------------
  // Accessors
  // --------------------------------------------------------------------------

  public camera(): CameraController { return this.cameraCtrl; }
  public layers(): LayerManager { return this.layerMgr; }
  public lighting(): LightingService { return this.lightingSvc; }
  public selection(): SelectionManager { return this.selectionMgr; }
  public terrain(): TerrainService { return this.terrainSvc; }
  public renderer(): WebGL2Renderer { return this.gl; }
  public surfaceId(): string { return SURFACE_ID; }

  public on(listener: EarthEngineListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public stats(): EarthEngineStats {
    const rect = this.canvas.getBoundingClientRect();
    return {
      fps: this.smoothedFps,
      frameMs: this.lastFrameMs,
      drawCalls: this.drawCallCount,
      enabledLayers: this.layerMgr.ordered(true).length,
      viewport: { width: rect.width, height: rect.height },
    };
  }

  // --------------------------------------------------------------------------
  // Internals — boot
  // --------------------------------------------------------------------------

  private configFromCamera(c: CameraDefaults): ConstructorParameters<typeof CameraController>[0] {
    return {
      eyeEcef: c.eyeEcef,
      targetEcef: c.targetEcef,
      fovYRadians: c.fovYRadians,
      nearMeters: c.nearMeters,
      farMeters: c.farMeters,
    };
  }

  private bootstrapLayers(): void {
    // Order 0–10: base planet + atmosphere.
    // Order 100: surface labels.
    // Future modules add layers with order >= 200.
    const defaults: ReadonlyArray<{ id: string; displayName: string; kind: import('./types/layer').LayerKind; order: number }> = [
      { id: 'earth-surface', displayName: 'Earth Surface', kind: 'earth-surface', order: 0 },
      { id: 'terrain', displayName: 'Terrain', kind: 'terrain', order: 1 },
      { id: 'atmosphere', displayName: 'Atmosphere', kind: 'atmosphere', order: 10 },
      { id: 'clouds', displayName: 'Clouds', kind: 'clouds', order: 20 },
      { id: 'satellites', displayName: 'Satellites', kind: 'satellite', order: 200 },
      { id: 'aircraft', displayName: 'Aircraft', kind: 'aircraft', order: 210 },
      { id: 'ships', displayName: 'Ships', kind: 'ship', order: 220 },
      { id: 'weather', displayName: 'Weather', kind: 'weather', order: 230 },
      { id: 'sensors', displayName: 'Sensors', kind: 'sensor', order: 240 },
      { id: 'routes', displayName: 'Routes', kind: 'route', order: 250 },
      { id: 'heatmaps', displayName: 'Heatmaps', kind: 'heatmap', order: 260 },
      { id: 'labels', displayName: 'Labels', kind: 'labels', order: 300 },
      { id: 'selection', displayName: 'Selection Highlight', kind: 'selection', order: 400 },
      { id: 'debug', displayName: 'Debug', kind: 'debug', order: 500 },
      { id: 'diagnostics', displayName: 'Diagnostics', kind: 'diagnostics', order: 600 },
    ];
    const startup = new Set(this.config.startupLayers);
    for (const d of defaults) {
      this.layerMgr.register({
        id: asLayerId(d.id),
        displayName: d.displayName,
        kind: d.kind,
        order: d.order,
        defaultEnabled: startup.has(d.id),
      });
    }
  }

  private bootstrapRenderables(): void {
    // Surface mesh (uploaded once, used by SurfaceRenderable).
    const surfaceMesh = sphereMesh({
      id: 'argus.globe.surface.mesh',
      latitudeBands: 96,
      longitudeBands: 128,
    });
    this.gl.uploadMesh(surfaceMesh);
    this.layerMgr.attach(asLayerId('earth-surface'), new SurfaceRenderable([0.18, 0.32, 0.55]));

    // Atmosphere shell.
    if (this.config.atmosphere.enabled) {
      const atmoMesh = sphereMesh({
        id: 'argus.globe.atmosphere.mesh',
        radius: WGS84_A * 1.025,
        polarRadius: WGS84_C * 1.025,
        latitudeBands: 32,
        longitudeBands: 48,
      });
      this.gl.uploadMesh(atmoMesh);
      this.layerMgr.attach(asLayerId('atmosphere'), new AtmosphereRenderable({
        planetRadius: WGS84_A,
        shellRadius: WGS84_A * 1.025,
        rayleighStrength: this.config.atmosphere.rayleigh,
        mieStrength: this.config.atmosphere.mie,
      }));
    }
  }

  private bootstrapSubscriptions(): void {
    // Camera changes notify listeners + bus.
    let lastCameraSnapshot: CameraState | null = null;
    const cameraSub = setInterval(() => {
      const snap = this.cameraCtrl.snapshot();
      if (lastCameraSnapshot &&
          lastCameraSnapshot.positionEcef[0] === snap.positionEcef[0] &&
          lastCameraSnapshot.positionEcef[1] === snap.positionEcef[1] &&
          lastCameraSnapshot.positionEcef[2] === snap.positionEcef[2] &&
          lastCameraSnapshot.targetEcef[0] === snap.targetEcef[0] &&
          lastCameraSnapshot.targetEcef[1] === snap.targetEcef[1] &&
          lastCameraSnapshot.targetEcef[2] === snap.targetEcef[2]) {
        return;
      }
      lastCameraSnapshot = snap;
      this.notify({ kind: 'camera', state: snap });
      this.busPublish('earth:camera-changed', snap);
    }, 50);

    // Frame loop.
    this.scheduler.onFrame((frame) => this.frame(frame));

    // Input routing.
    const inputSub = this.input.on((intent) => this.routeInput(intent));
    this.offHandles.push(() => clearInterval(cameraSub));
    this.offHandles.push(inputSub);

    // Layer events.
    const layerSub = this.layerMgr.on((event) => {
      this.notify({ kind: 'layer', event });
      if (event.kind === 'enabled') this.busPublish('earth:layer-enabled', event.id as never);
      else if (event.kind === 'disabled') this.busPublish('earth:layer-disabled', event.id as never);
      else if (event.kind === 'reordered') this.busPublish('earth:layer-order-changed', event.order as never);
    });
    this.offHandles.push(layerSub);

    // Lighting events.
    const lightingSub = this.lightingSvc.onChange((snapshot) => {
      this.notify({ kind: 'lighting', snapshot });
    });
    this.offHandles.push(lightingSub);

    // Selection events.
    const selectionSub: SelectionListener = (event) => {
      if (event.kind === 'select') {
        this.notify({ kind: 'selection', hit: event.hit });
      } else {
        this.notify({ kind: 'hover', hit: event.hit });
      }
    };
    const selectionOff = this.selectionMgr.on(selectionSub);
    this.offHandles.push(selectionOff);

    // Resize observer.
    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => this.resize())
      : null;
    ro?.observe(this.canvas);
    if (ro) this.offHandles.push(() => ro.disconnect());

    // Canvas pixel ratio tracking.
    const mq = typeof matchMedia !== 'undefined' ? matchMedia('(resolution: 2dppx)') : null;
    const mqHandler = (): void => this.resize();
    mq?.addEventListener('change', mqHandler);
    if (mq) this.offHandles.push(() => mq.removeEventListener('change', mqHandler));
  }

  private routeInput(intent: InputIntent): void {
    switch (intent.kind) {
      case 'orbit':
        this.cameraCtrl.orbit(intent.deltaHeadingRadians, intent.deltaPitchRadians);
        return;
      case 'pan': {
        // Convert ENU pan delta into ECEF using the current anchor.
        // For now, treat as a simple translation along the local horizontal.
        // (Camera-relative pan is left for E2.)
        this.cameraCtrl.pan(intent.deltaEcef);
        return;
      }
      case 'zoom':
        this.cameraCtrl.zoom(intent.deltaMeters);
        return;
      case 'cancel-transition':
        this.cameraCtrl.cancelTransition();
        return;
      case 'pick':
        this.handlePick(intent.ndcX, intent.ndcY, 'select');
        return;
      case 'hover':
        this.handlePick(intent.ndcX, intent.ndcY, 'hover');
        return;
      case 'context':
        // Right-click — Phase E2: open contextual actions.
        return;
    }
  }

  private handlePick(ndcX: number, ndcY: number, kind: 'select' | 'hover'): void {
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const cameraForward = this.computeCameraForward();
    const cameraRight = this.computeCameraRight(cameraForward);
    const cameraUp = this.computeCameraUp(cameraForward, cameraRight);
    const ray = rayFromCamera(
      this.cameraCtrl.eye,
      cameraForward,
      cameraRight,
      cameraUp,
      ndcX,
      ndcY,
      this.cameraCtrl.fov,
      aspect,
    );
    const hit = this.selectionMgr.pickFromLayers(ray, this.layerMgr.ordered(true));
    if (kind === 'select') this.selectionMgr.setSelected(hit?.renderableId ?? null);
    else this.selectionMgr.setHover(hit?.renderableId ?? null);
    this.notify(kind === 'select' ? { kind: 'pick', hit } : { kind: 'hover', hit });
  }

  private computeCameraForward(): Vec3 {
    const ex = this.cameraCtrl.eye, tg = this.cameraCtrl.target;
    const dx = tg[0] - ex[0], dy = tg[1] - ex[1], dz = tg[2] - ex[2];
    const l = Math.hypot(dx, dy, dz);
    return [dx / l, dy / l, dz / l];
  }

  private computeCameraRight(forward: Vec3): Vec3 {
    // right = forward × worldUp
    const upX = 0, upY = 0, upZ = 1;
    const rx = forward[1] * upZ - forward[2] * upY;
    const ry = forward[2] * upX - forward[0] * upZ;
    const rz = forward[0] * upY - forward[1] * upX;
    const l = Math.hypot(rx, ry, rz);
    return [rx / l, ry / l, rz / l];
  }

  private computeCameraUp(forward: Vec3, right: Vec3): Vec3 {
    const ux = right[1] * forward[2] - right[2] * forward[1];
    const uy = right[2] * forward[0] - right[0] * forward[2];
    const uz = right[0] * forward[1] - right[1] * forward[0];
    return [ux, uy, uz];
  }

  // --------------------------------------------------------------------------
  // Frame
  // --------------------------------------------------------------------------

  private frame(frame: FrameEvent): void {
    if (!this.running) return;
    const startMs = performance.now();

    this.cameraCtrl.update(frame.deltaSeconds);
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const view = this.cameraCtrl.viewMatrix();
    const proj = this.cameraCtrl.projectionMatrix(undefined, aspect);
    const vp = this.cameraCtrl.viewProjectionMatrix(undefined, aspect);

    const draws: DrawCall[] = [];
    const renderCtx: RenderContext = {
      view,
      projection: proj,
      viewProjection: vp,
      cameraPositionEcef: this.cameraCtrl.eye,
      timeSeconds: frame.timeSeconds,
      deltaSeconds: frame.deltaSeconds,
      devicePixelRatio: this.config.render.devicePixelRatioCap,
    };

    for (const layer of this.layerMgr.ordered(true)) {
      const impl = this.layerMgr.get(layer.descriptor.id);
      if (!impl) continue;
      for (const r of impl.getRenderables()) {
        try {
          r.update(renderCtx);
          for (const call of r.draw(renderCtx)) {
            draws.push({
              materialId: call.materialId,
              meshId: call.meshId,
              model: identity(),
              uniforms: new Map(),
              sortKey: call.sortKey,
            });
          }
        } catch (cause) {
          this.notifyError(`renderable:${r.descriptor.id}`, String(cause));
        }
      }
    }

    const lightingSnap = this.lightingSvc.snapshot();
    const rect = this.canvas.getBoundingClientRect();
    this.drawCallCount = draws.length;
    this.gl.render({
      clearColor: this.config.render.clearColor,
      view,
      projection: proj,
      viewProjection: vp,
      cameraPositionEcef: this.cameraCtrl.eye,
      sunDirectionEcef: lightingSnap.sunDirectionEcef,
      ambientColor: lightingSnap.ambientColor,
      ambientIntensity: lightingSnap.ambientIntensity,
      sunIntensity: lightingSnap.sunIntensity,
      viewport: { width: rect.width, height: rect.height },
      devicePixelRatio: this.config.render.devicePixelRatioCap,
      draws,
    });

    const frameMs = performance.now() - startMs;
    this.lastFrameMs = frameMs;
    const instantFps = 1000 / Math.max(1, frameMs);
    this.smoothedFps = this.smoothedFps * 0.9 + instantFps * 0.1;
    this.notify({ kind: 'frame', stats: this.stats() });
    this.busPublish('earth:frame-rendered', frameMs as never);
  }

  // --------------------------------------------------------------------------
  // Helpers
  // --------------------------------------------------------------------------

  private notify(event: EarthEngineEvent): void {
    for (const l of Array.from(this.listeners)) {
      try {
        l(event);
      } catch (cause) {
        this.logger.warning(`EarthEngine listener threw: ${String(cause)}`);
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

  public notifyError(where: string, message: string): void {
    this.notify({ kind: 'error', where, message });
    this.busPublish('earth:error', where as never, message as never);
  }

  // --------------------------------------------------------------------------
  // Registration helpers (used by module plugins at boot)
  // --------------------------------------------------------------------------

  public registerLayer(descriptor: import('./types/layer').LayerDescriptor): LayerId {
    return this.layerMgr.register(descriptor).descriptor.id;
  }

  public registerRenderable(layerId: LayerId, renderable: Renderable): void {
    this.layerMgr.attach(layerId, renderable);
  }

  public registerPickable(p: Pickable): () => void {
    return this.selectionMgr.registerPickable(p);
  }

  public registerCameraPreset(preset: CameraPreset): void {
    this.cameraCtrl.registerPreset(preset);
  }
}

/**
 * Factory — keeps `new EarthEngineImpl(...)` out of the plugin
 * file so the plugin owns the lifecycle wiring.
 */
export function createEarthEngine(options: EarthEngineOptions): EarthEngineImpl {
  return new EarthEngineImpl(options);
}
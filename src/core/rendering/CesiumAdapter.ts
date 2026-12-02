/**
 * @fileoverview CesiumAdapter.ts
 * @description Concrete RendererInterface implementation backed by CesiumJS.
 * This is the ONLY module allowed to import Cesium types directly.
 */

import {
  Viewer,
  Cartesian3,
  Cartesian2,
  Math as CesiumMath,
  JulianDate,
  UrlTemplateImageryProvider,
  Entity,
  Color,
  Cartographic,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  EllipsoidTerrainProvider,
  PolylineCollection,
  Material,
  ConstantProperty,
  type ImageryLayer,
} from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

import type {
  RendererInterface,
  ManagedObject,
  ViewState,
  InitialViewConfig,
  RendererPerformanceMetrics,
  CameraInfo,
  SelectionCallbacks,
} from './RendererInterface';
import type { GlobeLayerId, GlobeLayerState, LightingConfig, PickResult } from './layer-types';
import { getImageryProvider, SENTINEL2_IMAGERY } from './imagery-providers';

const DEFAULT_HOME: ViewState = {
  currentTime: Date.now(),
  cameraPosition: [0, 20, 15_000_000],
  fieldOfView: 60,
};

const LAYER_DEFINITIONS: ReadonlyArray<{ id: GlobeLayerId; displayName: string; defaultEnabled: boolean }> = [
  { id: 'imagery', displayName: 'Imagery', defaultEnabled: true },
  { id: 'terrain', displayName: 'Terrain', defaultEnabled: false },
  { id: 'atmosphere', displayName: 'Atmosphere', defaultEnabled: true },
  { id: 'grid', displayName: 'Grid', defaultEnabled: false },
  { id: 'labels', displayName: 'Labels', defaultEnabled: false },
  { id: 'selection', displayName: 'Selection', defaultEnabled: true },
  { id: 'debug', displayName: 'Debug', defaultEnabled: false },
  { id: 'satellites', displayName: 'Satellites', defaultEnabled: false },
  { id: 'aircraft', displayName: 'Aircraft', defaultEnabled: false },
  { id: 'ships', displayName: 'Ships', defaultEnabled: false },
  { id: 'weather', displayName: 'Weather', defaultEnabled: false },
  { id: 'telemetry', displayName: 'Telemetry', defaultEnabled: false },
  { id: 'routes', displayName: 'Mission Routes', defaultEnabled: false },
  { id: 'sensors', displayName: 'Sensors', defaultEnabled: false },
  { id: 'heatmaps', displayName: 'Heatmaps', defaultEnabled: false },
  { id: 'ground-stations', displayName: 'Ground Stations', defaultEnabled: false },
  { id: 'coverage', displayName: 'Coverage', defaultEnabled: false },
];

const GRID_INTERVAL_DEG = 15;

export class CesiumAdapter implements RendererInterface {
  public readonly name = 'Cesium';

  private viewer: Viewer | null = null;
  private readonly managedObjects = new Map<string, Entity>();
  private imageryLayer: ImageryLayer | null = null;
  private lastFps = 60;
  private lastFrameTimeMs = 16.67;
  private fpsListener: (() => void) | undefined;
  private readonly layerEnabled = new Map<GlobeLayerId, boolean>();
  private gridPolylines: PolylineCollection | null = null;
  private inputHandler: ScreenSpaceEventHandler | null = null;
  private lastHoverPickAt = 0;
  private selectionCallbacks: SelectionCallbacks = {};
  private readonly pickListeners = new Set<(result: PickResult | null) => void>();
  private readonly hoverListeners = new Set<(result: PickResult | null) => void>();
  private highlightedId: string | null = null;
  private mountedContainerId: string | null = null;
  private initialViewConfig: InitialViewConfig | undefined;

  public constructor() {
    for (const def of LAYER_DEFINITIONS) {
      this.layerEnabled.set(def.id, def.defaultEnabled);
    }
  }

  async mount(containerId: string, initialViewConfig?: InitialViewConfig): Promise<void> {
    if (this.viewer) {
      throw new Error('CesiumAdapter is already mounted. Call unmount() first.');
    }

    const container = document.getElementById(containerId);
    if (!container) {
      throw new Error(`CesiumAdapter: container element "${containerId}" not found.`);
    }

    this.mountedContainerId = containerId;
    this.initialViewConfig = initialViewConfig;

    const viewer = new Viewer(container, {
      animation: false,
      timeline: false,
      baseLayerPicker: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: false,
      fullscreenButton: false,
      vrButton: false,
      infoBox: false,
      selectionIndicator: false,
      baseLayer: false,
      creditContainer: document.createElement('div'),
      terrainProvider: new EllipsoidTerrainProvider(),
      requestRenderMode: true,
      maximumRenderTimeChange: 60,
    });
    this.viewer = viewer;
    viewer.clock.shouldAnimate = false;

    // Earth content is theme-independent — fixed deep-space backdrop.
    viewer.scene.backgroundColor = Color.fromCssColorString('#000000');
    container.style.backgroundColor = '#000000';

    this.applyLayerStates();
    this.setImagerySource(SENTINEL2_IMAGERY.id);
    this.installFpsTracker();
    this.installInputHandler();

    const view = initialViewConfig?.camera ?? DEFAULT_HOME;
    const worldTime = initialViewConfig?.worldTime ?? view.currentTime;
    await this.applyViewState(view, 0);
    if (this.viewer !== viewer || viewer.isDestroyed()) return;

    viewer.clock.currentTime = JulianDate.fromDate(new Date(worldTime));
    this.setLighting({ utcSeconds: worldTime / 1000 });
  }

  unmount(): void {
    if (!this.viewer) return;

    this.inputHandler?.destroy();
    this.inputHandler = null;
    this.gridPolylines = null;

    if (this.fpsListener) {
      this.viewer.scene.postRender.removeEventListener(this.fpsListener);
      this.fpsListener = undefined;
    }

    this.managedObjects.clear();
    this.imageryLayer = null;
    this.viewer.destroy();
    this.viewer = null;
    this.mountedContainerId = null;
  }

  resize(newWidth: number, newHeight: number): void {
    if (!this.viewer || newWidth <= 0 || newHeight <= 0) return;
    this.viewer.resize();
  }

  async updateView(desiredState: ViewState, durationMs: number): Promise<void> {
    await this.applyViewState(desiredState, durationMs);
  }

  addObject(object: ManagedObject, worldPosition?: readonly [number, number, number]): void {
    if (!this.viewer) return;

    const position = worldPosition ?? this.centerFromBounds(object);
    if (!position) return;

    const entity = this.viewer.entities.add({
      id: object.id,
      name: object.name,
      position: Cartesian3.fromDegrees(position[0], position[1], position[2]),
      point: {
        pixelSize: 10,
        color: Color.CYAN,
        outlineColor: Color.WHITE,
        outlineWidth: 1,
      },
      description: object.name,
    });

    this.managedObjects.set(object.id, entity);
    this.viewer.scene.requestRender();
  }

  removeObject(objectId: string): void {
    if (!this.viewer) return;
    const entity = this.managedObjects.get(objectId);
    if (!entity) return;
    this.viewer.entities.remove(entity);
    this.managedObjects.delete(objectId);
    this.viewer.scene.requestRender();
  }

  setImagerySource(sourceName: string, config?: Readonly<Record<string, unknown>>): void {
    if (!this.viewer) return;

    const providerConfig = getImageryProvider(sourceName);
    if (!providerConfig) {
      console.warn(`CesiumAdapter: unknown imagery source "${sourceName}".`);
      return;
    }

    const url = typeof config?.url === 'string' ? config.url : providerConfig.url;
    const maximumLevel =
      typeof config?.maximumLevel === 'number'
        ? config.maximumLevel
        : providerConfig.maximumLevel ?? 18;

    const provider = new UrlTemplateImageryProvider({
      url,
      maximumLevel,
      credit: providerConfig.credit,
    });

    if (this.imageryLayer) {
      this.viewer.imageryLayers.remove(this.imageryLayer, true);
      this.imageryLayer = null;
    }

    this.imageryLayer = this.viewer.imageryLayers.addImageryProvider(provider);
    this.imageryLayer.show = this.isLayerEnabled('imagery');
    this.viewer.scene.requestRender();
  }

  getPerformanceMetrics(): Promise<RendererPerformanceMetrics> {
    return Promise.resolve({
      fps: this.lastFps,
      frameTimeMs: this.lastFrameTimeMs,
    });
  }

  getCameraInfo(): CameraInfo | undefined {
    if (!this.viewer) return undefined;

    const cartographic = Cartographic.fromCartesian(this.viewer.camera.positionWC);
    return {
      longitude: CesiumMath.toDegrees(cartographic.longitude),
      latitude: CesiumMath.toDegrees(cartographic.latitude),
      height: cartographic.height,
      heading: CesiumMath.toDegrees(this.viewer.camera.heading),
      pitch: CesiumMath.toDegrees(this.viewer.camera.pitch),
      roll: CesiumMath.toDegrees(this.viewer.camera.roll),
    };
  }

  getActiveObjectCount(): number {
    return this.managedObjects.size;
  }

  isReady(): boolean {
    return this.viewer !== null && !this.viewer.isDestroyed();
  }

  setLayerEnabled(layerId: GlobeLayerId, enabled: boolean): void {
    this.layerEnabled.set(layerId, enabled);
    this.applyLayerState(layerId);
    this.viewer?.scene.requestRender();
  }

  isLayerEnabled(layerId: GlobeLayerId): boolean {
    return this.layerEnabled.get(layerId) ?? false;
  }

  listLayers(): ReadonlyArray<GlobeLayerState> {
    return LAYER_DEFINITIONS.map((def) => ({
      id: def.id,
      displayName: def.displayName,
      enabled: this.isLayerEnabled(def.id),
    }));
  }

  setLighting(config: LightingConfig): void {
    if (!this.viewer) return;

    const scene = this.viewer.scene;
    scene.globe.enableLighting = true;

    if (config.sunDirectionEcef) {
      const [x, y, z] = config.sunDirectionEcef;
      const direction = Cartesian3.normalize(new Cartesian3(x, y, z), new Cartesian3());
      (scene.light as unknown as { direction: Cartesian3 }).direction = direction;
    } else {
      const date = new Date(config.utcSeconds * 1000);
      this.viewer.clock.currentTime = JulianDate.fromDate(date);
    }

    if (config.ambientIntensity !== undefined) {
      scene.globe.atmosphereLightIntensity = config.ambientIntensity;
    }
    scene.requestRender();
  }

  setGridEnabled(enabled: boolean): void {
    this.setLayerEnabled('grid', enabled);
  }

  setAtmosphereEnabled(enabled: boolean): void {
    this.setLayerEnabled('atmosphere', enabled);
  }

  setLabelsEnabled(enabled: boolean): void {
    this.setLayerEnabled('labels', enabled);
  }

  setSelectionCallbacks(callbacks: SelectionCallbacks): void {
    this.selectionCallbacks = callbacks;
  }

  setHighlightedObject(objectId: string | null): void {
    if (!this.viewer || !this.isLayerEnabled('selection')) return;

    if (this.highlightedId && this.highlightedId !== objectId) {
      const prev = this.managedObjects.get(this.highlightedId);
      if (prev?.point) {
        prev.point.color = new ConstantProperty(Color.CYAN);
        prev.point.pixelSize = new ConstantProperty(10);
      }
    }

    this.highlightedId = objectId;

    if (objectId) {
      const entity = this.managedObjects.get(objectId);
      if (entity?.point) {
        entity.point.color = new ConstantProperty(Color.YELLOW);
        entity.point.pixelSize = new ConstantProperty(14);
      }
    }
    this.viewer.scene.requestRender();
  }

  async reload(): Promise<void> {
    if (!this.viewer || !this.mountedContainerId) return;
    const containerId = this.mountedContainerId;
    const config = this.initialViewConfig;
    this.unmount();
    await this.mount(containerId, config);
  }

  onPick(callback: (result: PickResult | null) => void): () => void {
    this.pickListeners.add(callback);
    return () => {
      this.pickListeners.delete(callback);
    };
  }

  onHover(callback: (result: PickResult | null) => void): () => void {
    this.hoverListeners.add(callback);
    return () => {
      this.hoverListeners.delete(callback);
    };
  }

  // --------------------------------------------------------------------------
  // Private
  // --------------------------------------------------------------------------

  private applyLayerStates(): void {
    for (const def of LAYER_DEFINITIONS) {
      this.applyLayerState(def.id);
    }
  }

  private applyLayerState(layerId: GlobeLayerId): void {
    if (!this.viewer) return;
    const enabled = this.isLayerEnabled(layerId);
    const globe = this.viewer.scene.globe;

    switch (layerId) {
      case 'imagery':
        if (this.imageryLayer) this.imageryLayer.show = enabled;
        break;
      case 'terrain':
        globe.depthTestAgainstTerrain = enabled;
        break;
      case 'atmosphere':
        globe.showGroundAtmosphere = enabled;
        if (this.viewer.scene.skyAtmosphere) {
          this.viewer.scene.skyAtmosphere.show = enabled;
        }
        break;
      case 'grid':
        if (enabled && !this.gridPolylines) this.buildGrid();
        if (this.gridPolylines) this.gridPolylines.show = enabled;
        break;
      case 'labels':
        // Placeholder — future label layer attaches entities here.
        break;
      case 'selection':
        // Selection highlight controlled via setHighlightedObject.
        break;
      case 'debug':
        this.viewer.scene.debugShowFramesPerSecond = enabled;
        break;
      default:
        break;
    }
  }

  private buildGrid(): void {
    if (!this.viewer) return;

    const polylines = new PolylineCollection();
    const gridColor = Color.fromCssColorString('#4a6080').withAlpha(0.35);

    for (let lat = -90; lat <= 90; lat += GRID_INTERVAL_DEG) {
      const positions: Cartesian3[] = [];
      for (let lon = -180; lon <= 180; lon += 2) {
        positions.push(Cartesian3.fromDegrees(lon, lat, 0));
      }
      polylines.add({
        positions,
        width: lat === 0 ? 1.5 : 0.8,
        material: Material.fromType('Color', { color: lat === 0 ? gridColor.withAlpha(0.6) : gridColor }),
      });
    }

    for (let lon = -180; lon < 180; lon += GRID_INTERVAL_DEG) {
      const positions: Cartesian3[] = [];
      for (let lat = -90; lat <= 90; lat += 2) {
        positions.push(Cartesian3.fromDegrees(lon, lat, 0));
      }
      polylines.add({
        positions,
        width: lon === 0 ? 1.5 : 0.8,
        material: Material.fromType('Color', { color: lon === 0 ? gridColor.withAlpha(0.6) : gridColor }),
      });
    }

    polylines.show = this.isLayerEnabled('grid');
    this.viewer.scene.primitives.add(polylines);
    this.gridPolylines = polylines;
  }

  private installInputHandler(): void {
    if (!this.viewer) return;

    this.inputHandler = new ScreenSpaceEventHandler(this.viewer.scene.canvas);

    this.inputHandler.setInputAction((movement: { position: { x: number; y: number } }) => {
      const result = this.pickAt(movement.position.x, movement.position.y);
      for (const listener of Array.from(this.pickListeners)) listener(result);
      this.selectionCallbacks.onPick?.(result);
      if (result?.objectId) {
        this.setHighlightedObject(result.objectId);
        this.selectionCallbacks.onFocus?.(result.objectId);
      } else {
        this.setHighlightedObject(null);
      }
    }, ScreenSpaceEventType.LEFT_CLICK);

    this.inputHandler.setInputAction((movement: { endPosition: { x: number; y: number } }) => {
      const now = performance.now();
      if (now - this.lastHoverPickAt < 50) return;
      this.lastHoverPickAt = now;
      const result = this.pickAt(movement.endPosition.x, movement.endPosition.y);
      for (const listener of Array.from(this.hoverListeners)) listener(result);
      this.selectionCallbacks.onHover?.(result);
    }, ScreenSpaceEventType.MOUSE_MOVE);
  }

  private pickAt(screenX: number, screenY: number): PickResult | null {
    if (!this.viewer) return null;

    const screenPos = new Cartesian2(screenX, screenY);
    const picked = this.viewer.scene.pick(screenPos);
    let objectId: string | null = null;

    if (picked && typeof picked === 'object' && 'id' in picked) {
      const id = (picked as { id?: string | Entity }).id;
      objectId = typeof id === 'string' ? id : (id as Entity | undefined)?.id ?? null;
    }

    const ray = this.viewer.camera.getPickRay(screenPos);
    if (!ray) return null;

    const intersection = this.viewer.scene.globe.pick(ray, this.viewer.scene);
    if (!intersection) return null;

    const carto = Cartographic.fromCartesian(intersection);
    return {
      objectId,
      longitude: CesiumMath.toDegrees(carto.longitude),
      latitude: CesiumMath.toDegrees(carto.latitude),
      height: carto.height,
    };
  }

  private async applyViewState(state: ViewState, durationMs: number): Promise<void> {
    const viewer = this.viewer;
    if (!viewer || viewer.isDestroyed()) return;

    const destination = Cartesian3.fromDegrees(
      state.cameraPosition[0],
      state.cameraPosition[1],
      state.cameraPosition[2],
    );

    const flyOptions: Parameters<Viewer['camera']['flyTo']>[0] = {
      destination,
      duration: durationMs / 1000,
    };

    if (state.cameraTarget) {
      flyOptions.orientation = {
        direction: Cartesian3.normalize(
          Cartesian3.subtract(
            Cartesian3.fromDegrees(
              state.cameraTarget[0],
              state.cameraTarget[1],
              state.cameraTarget[2],
            ),
            destination,
            new Cartesian3(),
          ),
          new Cartesian3(),
        ),
        up: Cartesian3.UNIT_Z,
      };
    }

    await viewer.camera.flyTo(flyOptions);

    if (this.viewer !== viewer || viewer.isDestroyed()) return;

    if (state.currentTime) {
      viewer.clock.currentTime = JulianDate.fromDate(new Date(state.currentTime));
      this.setLighting({ utcSeconds: state.currentTime / 1000 });
    }
  }

  private installFpsTracker(): void {
    if (!this.viewer) return;

    let lastTime = performance.now();
    this.fpsListener = () => {
      const now = performance.now();
      const delta = now - lastTime;
      if (delta > 0) {
        this.lastFrameTimeMs = delta;
        this.lastFps = 1000 / delta;
      }
      lastTime = now;
    };
    this.viewer.scene.postRender.addEventListener(this.fpsListener);
  }

  private centerFromBounds(
    object: ManagedObject,
  ): readonly [number, number, number] | undefined {
    if (!object.bounds) return undefined;
    const [minX, minY, minZ, maxX, maxY, maxZ] = object.bounds;
    return [
      (minX + maxX) / 2,
      (minY + maxY) / 2,
      (minZ + maxZ) / 2,
    ];
  }
}

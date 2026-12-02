/**
 * @fileoverview RendererInterface.ts
 * @description SDK-agnostic contract for any rendering backend (Cesium, Three.js, etc.).
 * ARGUS depends only on this interface and its associated types.
 */

import type {
  GlobeLayerId,
  GlobeLayerState,
  LightingConfig,
  PickResult,
  SelectionCallbacks,
} from './layer-types';

/** Abstract 3D object managed by the renderer. */
export interface ManagedObject {
  readonly id: string;
  readonly name: string;
  readonly bounds?: Readonly<[number, number, number, number, number, number]>;
  readonly metadata: Readonly<Record<string, unknown>>;
}

/** Camera and view state in geographic coordinates. */
export interface ViewState {
  /** Simulation or world time (milliseconds since epoch). */
  readonly currentTime: number;
  /** Camera position as [longitude°, latitude°, heightMeters]. */
  readonly cameraPosition: readonly [number, number, number];
  /** Optional look-at target as [longitude°, latitude°, heightMeters]. */
  readonly cameraTarget?: readonly [number, number, number];
  /** Field of view in degrees. */
  readonly fieldOfView?: number;
}

/** Initial mount configuration. */
export interface InitialViewConfig {
  readonly camera?: ViewState;
  readonly worldTime?: number;
}

/** Performance metrics reported to diagnostics. */
export interface RendererPerformanceMetrics {
  readonly fps: number;
  readonly frameTimeMs: number;
}

/** Camera telemetry for diagnostics overlays. */
export interface CameraInfo {
  readonly longitude: number;
  readonly latitude: number;
  readonly height: number;
  readonly heading: number;
  readonly pitch: number;
  readonly roll: number;
}

/**
 * Abstract contract every rendering engine adapter must implement.
 * Concrete adapters (e.g. CesiumAdapter) are the only modules that
 * import third-party rendering SDKs.
 */
export interface RendererInterface {
  /** Human-readable backend name (e.g. "Cesium"). */
  readonly name: string;

  mount(containerId: string, initialViewConfig?: InitialViewConfig): Promise<void>;
  unmount(): void;
  resize(newWidth: number, newHeight: number): void;
  updateView(desiredState: ViewState, durationMs: number): Promise<void>;
  addObject(object: ManagedObject, worldPosition?: readonly [number, number, number]): void;
  removeObject(objectId: string): void;
  setImagerySource(sourceName: string, config?: Readonly<Record<string, unknown>>): void;
  getPerformanceMetrics(): Promise<RendererPerformanceMetrics>;
  getCameraInfo(): CameraInfo | undefined;
  getActiveObjectCount(): number;
  isReady(): boolean;

  /** Enable or disable a named globe layer. */
  setLayerEnabled(layerId: GlobeLayerId, enabled: boolean): void;
  isLayerEnabled(layerId: GlobeLayerId): boolean;
  listLayers(): ReadonlyArray<GlobeLayerState>;

  /** Update day/night lighting and sun direction. */
  setLighting(config: LightingConfig): void;

  /** Convenience toggles for common layers. */
  setGridEnabled(enabled: boolean): void;
  setAtmosphereEnabled(enabled: boolean): void;
  setLabelsEnabled(enabled: boolean): void;

  /** Wire pick/hover/focus callbacks for the selection framework. */
  setSelectionCallbacks(callbacks: SelectionCallbacks): void;

  /** Highlight a managed object (selection framework). */
  setHighlightedObject(objectId: string | null): void;

  /** Reload the globe view (imagery + layers). */
  reload(): Promise<void>;

  /** Subscribe to pick events; returns unsubscribe handle. */
  onPick(callback: (result: PickResult | null) => void): () => void;
  onHover(callback: (result: PickResult | null) => void): () => void;
}

export type {
  GlobeLayerId,
  GlobeLayerState,
  LightingConfig,
  PickResult,
  SelectionCallbacks,
} from './layer-types';

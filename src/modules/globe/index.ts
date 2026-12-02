/**
 * ARGUS Globe — Public API.
 *
 * Other modules, plugins, and the React shell import from this
 * barrel. No implementation details should leak.
 *
 * Example:
 *   import { EarthEngine, GLOBE_SERVICE_ID, globePlugin } from '@modules/globe';
 */

// Plugin + service identifiers.
export {
  GLOBE_PLUGIN_ID,
  GLOBE_SERVICE_ID,
  GLOBE_DOCK_PANEL_ID,
  globePlugin,
} from './globe-plugin';
export type { GlobeService } from './globe-plugin';

// Engine contract (bridged to renderer abstraction).
export type {
  BridgedEarthEngine as EarthEngine,
  BridgedEarthEngine,
  EarthEngineStats,
  EarthEngineEvent,
  EarthEngineListener,
} from './bridged-earth-engine';
export { createBridgedEarthEngine } from './bridged-earth-engine';

// Legacy WebGL2 engine (retained for reference, not mounted in UI).
export type { EarthEngine as LegacyEarthEngine } from './earth-engine';
export { createEarthEngine } from './earth-engine';

export { GlobeStatusPublisher } from './globe-status';
export type { GlobeStatusPhase, GlobeStatusSnapshot } from './globe-status';
export { presetToViewState, HOME_VIEW, FOCUS_EARTH_VIEW } from './camera/camera-bridge';
export type { CameraPreset } from './camera/presets';
export {
  CameraController,
  orientationForOrbit,
  composeMatrix,
} from './camera/camera-controller';

// Layers.
export type {
  Layer,
  LayerDescriptor,
  LayerKind,
  LayerListener,
} from './types/layer';
export { LayerManager } from './layers/layer-manager';

// Lighting.
export type {
  LightingService,
  LightingServiceOptions,
  LightingSnapshot,
  LightingUniforms,
  LightingListener,
} from './lighting/lighting-service';
export { LightingService as LightingServiceImpl, sunDirectionAt } from './lighting/lighting-service';

// Selection.
export type {
  SelectionManager,
  SelectionListener,
  PickHit,
  Pickable,
} from './selection/selection-manager';
export { SelectionManager as SelectionManagerImpl } from './selection/selection-manager';
export type { Ray } from './selection/ray';
export { rayFromCamera, intersectAabb, intersectEllipsoid } from './selection/ray';

// Input.
export type {
  InputManager,
  InputListener,
  InputIntent,
  InputManagerOptions,
} from './input/input-manager';
export { InputManager as InputManagerImpl } from './input/input-manager';

// Renderable contract.
export type {
  Renderable,
  RenderableDescriptor,
  RenderContext,
  RenderDrawCall,
} from './types/renderable';

// Configuration.
export type {
  EarthEngineConfiguration,
  RenderOptions,
  CameraDefaults,
  LightingDefaults,
  AtmosphereDefaults,
  DeepPartial,
} from './configuration/defaults';
export {
  DEFAULT_CONFIGURATION,
  mergeConfiguration,
} from './configuration/defaults';

// Renderables shipped with E1.
export { SurfaceRenderable } from './terrain/terrain-service';
export { AtmosphereRenderable } from './atmosphere/atmosphere';

// Math / geo.
export * from './math';
export * from './geo';
export type { Vec3 } from './math/vec3';
export type { Mat4 } from './math/mat4';
export type { Quat } from './math/quat';

// ID brands.
export {
  asLayerId,
  asRenderableId,
  asCameraPresetId,
  asSelectionId,
  asShaderId,
} from './types/ids';
export type { LayerId, RenderableId, CameraPresetId, SelectionId, ShaderId } from './types/ids';

// Events.
export type { EarthEventMap, CameraState, SelectionEvent } from './types/events';

// Commands.
export { GLOBE_COMMAND_IDS, registerGlobeCommands } from './commands/globe-commands';
export type { GlobeCommandIds } from './commands/globe-commands';

// React surface.
export { GlobeView } from './GlobeView';

// Renderer (advanced — most consumers don't need this directly).
export { WebGL2Renderer } from './rendering/webgl2-renderer';
export type { DrawCall, RenderInputs } from './rendering/webgl2-renderer';
export {
  sphereMesh,
  polylineMesh,
  pointsMesh,
} from './rendering/mesh-generators';
export type { MeshData } from './rendering/mesh-generators';
export type { ShaderSource } from './rendering/shaders';

// Utilities.
export {
  FrameScheduler,
  ResourceCache,
  Emitter,
  clamp,
  linear,
  easeInOutCubic,
  easeInOutQuint,
  easeInCubic,
  easeOutCubic,
} from './utilities';
export type { FrameEvent, FrameListener } from './utilities/frame-scheduler';
export type { Cacheable, ResourceCacheOptions } from './utilities/resource-cache';

// Terrain.
export type { TerrainService, TerrainSample } from './terrain/terrain-service';
export { StubTerrainService } from './terrain/terrain-service';
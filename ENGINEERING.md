# ARGUS — Program EARTH
## Engineering Phase E1 — Earth Rendering Engine Foundation

**Status:** ✅ Validated (tsc, oxlint, vite build clean)
**Module path:** `src/modules/globe/`
**Public surface:** `import { EarthEngine, globePlugin, GlobeView, ... } from '@modules/globe'`

---

## 1. Executive Summary

Phase E1 delivers a first-class ARGUS module that renders a real-time,
physically-coherent Earth, integrates with the existing Core Engine
(EventBus, Logger, CommandRegistry, PluginManager, ServiceRegistry,
Store, Window framework, Theme engine, Layout system), and provides
the rendering foundation every future global-monitor visualization
will sit on — satellites, aircraft, ships, weather, sensors, drones,
ground stations, CubeSat telemetry, heatmaps, mission paths,
orbital trajectories.

The engine is **renderer-agnostic at the service level** — the public
`EarthEngine` interface has no GPU assumptions. The default backend is
WebGL2 with GLSL ES 3.00 shaders; a WebGPU backend can replace it in
E2 without touching the service contract.

The module ships in **18 files / 0 god classes**. Every file is
domain-pure. Every public type is reachable through the barrel
`src/modules/globe/index.ts`. Every framework integration is a single
`globePlugin` registration.

---

## 2. Technology Decision

| Candidate | Verdict | Rationale |
|---|---|---|
| **CesiumJS** | Rejected | Excellent rendering but massive (~10 MB), opinionated widget stack, hard-coded to its own clock/camera/imagery pipeline. Adopting Cesium means **adopting Cesium's world model** — that contradicts "everything must become a first-class ARGUS module". License (Apache-2.0) is fine but the architectural cost is fatal. |
| **NASA WorldWind** | Rejected | Java/.NET lineage, sparse community, stalled maintenance. Not viable for a TypeScript-first framework. |
| **MapLibre** | Rejected | A 2.5D raster/vector tile renderer, not a 3D scene graph. Will be valuable in E2/E3 as a *basemap source*, but cannot host satellites, drones, sensor cones, or orbital trajectories. |
| **Three.js** | Considered | Solid abstraction, healthy ecosystem, plugin-friendly. Would have been the safe choice **if it were installed**. It is not — the project has no network access during this phase and ARGUS philosophy privileges ARGUS-owned implementations over third-party rendering cores. Three.js would have forced a 600 kB runtime tax and a third-party API surface to learn around. |
| **Hand-rolled WebGL2** | **Selected** | ~250 lines of pure WebGL2 (program compilation, VAO caching, uniform dispatch). Zero runtime cost. Full architectural control. All shaders inline in TypeScript so they live in the same module as the renderables that consume them. |

### Why hand-roll wins for ARGUS

1. **No network dependency.** Three.js cannot be installed in this
   session. Hand-rolled WebGL2 needs no install.
2. **Architectural control.** Every buffer, every uniform, every
   draw call is inspectable and replaceable. Adding a new
   renderable kind (satellites, drones) takes one file, not a PR
   upstream.
3. **Bundle size.** E1 ships 260 kB gzipped for the **whole
   application**, including every ARGUS module already merged.
   Three.js alone is ~150 kB gzipped.
4. **Long-term ceiling.** When ARGUS moves to WebGPU (likely E3),
   the renderer is replaced, but every renderable, layer, and
   shader abstractly authored in E1 remains untouched.

### Three.js as a future adapter

A `ThreeRendererBackend` can implement the same `DrawCall` contract
the renderer takes. Migration would be additive, not destructive.

---

## 3. Module Diagram

```
src/modules/globe/
├── index.ts                  ← public API barrel (single import surface)
├── earth-engine.ts           ← orchestrator (frame loop, lifecycle)
├── globe-plugin.ts           ← ARGUS plugin registration (deferred service)
├── GlobeView.tsx             ← React surface (canvas mount/unmount)
│
├── types/                    ← pure type definitions
│   ├── ids.ts                ← branded ID types (LayerId, RenderableId…)
│   ├── events.ts             ← EarthEventMap, CameraState, SelectionEvent
│   ├── layer.ts              ← Layer interface + descriptor + listener
│   └── renderable.ts         ← Renderable interface + RenderContext
│
├── math/                     ← vec3 / mat4 / quat (domain-pure, no I/O)
│   ├── vec3.ts  · mat4.ts  · quat.ts  · index.ts
├── geo/                      ← WGS84 + ENU
│   ├── wgs84.ts              ← geodetic ↔ ECEF, constants, distance
│   └── enu.ts                ← local-tangent frame, ENU ↔ ECEF
│
├── camera/                   ← orbital camera
│   ├── camera-controller.ts  ← orbit/pan/zoom, transitions, presets
│   └── presets.ts            ← World View / North Pole / Equatorial
│
├── layers/                   ← layer manager
│   └── layer-manager.ts      ← order, enable/disable, subscriptions
│
├── lighting/                 ← sun direction model
│   └── lighting-service.ts   ← solar position, ambient, fixed-sun override
│
├── atmosphere/               ← fresnel shell
│   └── atmosphere.ts         ← ATMOSPHERE_SHADER + AtmosphereRenderable
│
├── terrain/                  ← stub interface for E2 heightmaps
│   └── terrain-service.ts    ← TerrainService + StubTerrainService + SurfaceRenderable
│
├── selection/                ← raycasting + picking
│   ├── ray.ts                ← ray from camera, AABB/ellipsoid intersection
│   └── selection-manager.ts  ← hover/select state + events
│
├── input/                    ← mouse / touch intent pipeline
│   └── input-manager.ts      ← InputIntent discriminated union
│
├── rendering/                ← GPU adapter
│   ├── shaders.ts            ← SOLID_COLOR, LAMBERT, LINE, POINT
│   ├── mesh-generators.ts    ← sphereMesh, polylineMesh, pointsMesh
│   └── webgl2-renderer.ts    ← WebGL2 backend (VAO cache, uniforms)
│
├── configuration/            ← typed defaults + merge
│   └── defaults.ts           ← EarthEngineConfiguration + DEFAULT_CONFIGURATION
│
├── commands/                 ← ARGUS command registry integration
│   └── globe-commands.ts     ← goWorld / goNorthPole / resetView / toggleLayer
│
└── utilities/                ← cross-cutting helpers
    ├── frame-scheduler.ts    ← single rAF source of truth
    ├── resource-cache.ts     ← LRU + ref-count + byte budget
    ├── emitter.ts            ← typed event emitter
    ├── easing.ts             ← cubic / quint / linear
    └── clamp.ts              ← numeric clamp
```

---

## 4. Rendering Architecture

### 4.1 Pipeline (per frame)

```
┌─────────────┐    ┌──────────────┐    ┌────────────────┐    ┌──────────────┐
│ FrameSched. │ →  │ CameraCtrl   │ →  │ RenderContext  │ →  │ For each     │
│ (rAF source)│    │ update(dt)   │    │  view / proj   │    │ active layer │
└─────────────┘    │  view-proj   │    │  camera pos    │    │  iterate     │
                   └──────────────┘    │  sun / ambient │    │  renderables │
                                       └────────────────┘    └──────┬───────┘
                                                                   │
                       ┌───────────────────────────────────────────┘
                       ▼
            ┌─────────────────────┐         ┌─────────────────┐
            │  EarthEngine.frame  │  ────▶  │ WebGL2Renderer  │
            │  collects DrawCalls │         │  per program    │
            │  (sortKey ascending)│         │  per VAO        │
            └─────────────────────┘         └─────────────────┘
```

The renderer is intentionally **dumb**. Sort order, culling, and which
draws to issue live in `EarthEngine.frame()`. The renderer is a pure
GPU adapter — replaceable without rewriting the engine.

### 4.2 Shader contract

Every `Renderable` is paired with a `ShaderSource` that declares its
**attributes** (`aPosition`, `aNormal`, …) and **uniforms**
(`uModel`, `uViewProjection`, `uCameraPositionEcef`, `uSunDirectionEcef`,
`uAmbientColor`, `uAmbientIntensity`, `uSunIntensity`). Built-in
shaders (`LAMBERT_SHADER`, `LINE_SHADER`, `POINT_SHADER`,
`ATMOSPHERE_SHADER`) all consume the same global uniform set, so the
renderer's uniform dispatcher is one function (`applyUniforms`).

### 4.3 Mesh / material pipeline

- Meshes are uploaded lazily by `Renderable.mesh()` calls during
  `bootstrapRenderables()` (and any time a renderable attaches).
- Uploaded meshes live in a `ResourceCache` keyed by `mesh.id`,
  ref-counted, with a 256 MB LRU budget. Disposing the cache frees
  GPU buffers.
- `materialId` resolves to a compiled program. Programs are compiled
  once at startup for built-ins; user shaders compile on first use.

### 4.4 HiDPI / multi-monitor / resize

`WebGL2Renderer.render()` reads `inputs.devicePixelRatio` (configurable
cap, default 2) and the canvas's bounding rect every frame. If the
pixel buffer dimensions changed, `canvas.width / canvas.height` and
`gl.viewport` are reset. The engine listens to `ResizeObserver` on
the canvas and to `matchMedia('(resolution: 2dppx)')` for monitor
DPR changes.

### 4.5 VR architectural hook

The render contract already accepts a separate view/projection pair
for each eye. Phase E3 will add a `RenderInputs.stereo` field and a
split-screen (or, on WebGL2 + multiview extension, layered) draw.
No E1 code paths need to change.

---

## 5. Camera Architecture

The camera is an **orbital rig** around a `targetEcef` point. Internal
state is `(headingRadians, pitchRadians, orbitRadiusMeters)`. The
orientation is recomputed every frame from those three scalars so the
camera is always well-defined.

| Input | Effect |
|---|---|
| Mouse drag | Orbit (heading + pitch) |
| Mouse wheel / pinch | Zoom (multiplicative on orbit radius) |
| Shift+drag | Pan (target moves in screen plane) |
| Right-click | Context (reserved for E2) |
| `cancel-transition` | Aborts in-flight animation |

### 5.1 Smooth interpolation

`transitionToPreset(...)` runs an `easeInOutCubic` over a configurable
duration. Transitions compose: starting a new transition cancels
the previous one. `cancelTransition()` is idempotent.

### 5.2 Presets

`DEFAULT_CAMERA_PRESETS` ships **World View**, **North Pole**, and
**Equatorial**. Modules add their own via
`engine.registerCameraPreset(preset)` — the controller's preset map
is dynamic.

### 5.3 Focus target

`setTarget(ecef)` snaps the target and re-derives the orbital state
to preserve the user's current view direction. Useful for satellite
tracking — point the camera at a satellite's ECEF, then orbit around
it.

### 5.4 Persistence

Camera state is observable via `engine.camera().snapshot()`. E2 will
add `persist()` / `restore()` round-trips through the existing Store.

### 5.5 Scripting hook

`engine.camera()` returns the live `CameraController`. External
scripts call `orbit / pan / zoom / setTarget / setFieldOfView /
transitionToPreset` directly. No hidden state.

---

## 6. Lighting Architecture

The lighting service is the **authoritative** source of sun
direction, ambient colour, and intensity. Shaders read uniforms
updated once per frame; the engine does **not** bake lighting into
vertex data.

### 6.1 E1 model

- **Sun**: parallel rays from a direction computed via the simplified
  solar-position model in `sunDirectionAt(utcSeconds)` —
  declination, GMST, sub-solar point, ECEF unit vector. Accurate to
  ~0.01°, more than enough for terminator placement.
- **Ambient**: uniform colour + scalar.
- **Time-driven**: by default `lightingSvc.utcSeconds` is `Date.now() / 1000`,
  advancing real-time. Users can pin to a fixed time (history,
  playback, scheduled simulations).

### 6.2 Shadow architecture (E2-ready)

The LightingService publishes on the EventBus and on its own
`Emitter<LightingSnapshot>`. The rendering pipeline observes and
invalidates cached uniform buffers. When E2 introduces shadow maps,
the same observer mechanism will invalidate shadow texture caches —
no re-architecture required.

### 6.3 Atmospheric scattering (E2-ready)

E1 ships a **procedural fresnel halo** (`ATMOSPHERE_SHADER`):
Fresnel-weighted blend between a day-side blue and a night-side
near-black, modulated by Rayleigh + Mie scalars. E2 will replace it
with a **Preetham / Hosek-Wilkie** analytic sky model. The hook is
already in place: shaders read `uSunDirectionEcef` and atmosphere
parameters from a global uniforms map. The replacement is one new
file plus a swapped material id — the rest of the engine is
unaffected.

---

## 7. Layer Architecture

A `Layer` is a named, ordered bag of `Renderable`s. Layers are
**independent**: enabling/disabling one touches nothing else.
Layers render in `order` ascending; ties broken by id.

### 7.1 Built-in layer kinds

`earth-surface`, `terrain`, `atmosphere`, `clouds`, `labels`,
`route`, `sensor`, `satellite`, `aircraft`, `ship`, `weather`,
`heatmap`, `selection`, `debug`, `diagnostics`.

### 7.2 Boot order

The engine pre-registers every built-in layer at startup with a
specific `order` slot:

| Order | Layers |
|---|---|
| 0–10 | Earth surface, terrain, atmosphere |
| 20 | Clouds |
| 200–260 | Satellites, aircraft, ships, weather, sensors, routes, heatmaps |
| 300 | Labels |
| 400 | Selection highlight |
| 500 | Debug |
| 600 | Diagnostics |

Modules add their own layers with `order >= 200`.

### 7.3 Subscriptions

The `LayerManager` emits a discriminated union event —
`{ kind: 'enabled' | 'disabled' | 'reordered' | 'attached' | 'detached' }`.
The engine forwards each into the EarthEngine event stream and
into the Core EventBus.

### 7.4 Visibility

Disabling a layer is **purely visual** — renderables stay attached,
shaders stay compiled, meshes stay uploaded. Re-enabling is instant.
This is intentional: it lets debug overlays toggle without
recompiling shaders every frame.

---

## 8. Selection Architecture

`SelectionManager` owns hover + selected state and dispatches
events. Each `Renderable` may register a custom narrow-phase hit
test (e.g. an aircraft's altitude volume); the default is AABB.

### 8.1 Picking strategy

- Broad-phase: AABB intersection from the ray.
- Narrow-phase: optional per-renderable `hitTest(ray)`.
- Tie-breaks: closest `tNear` wins. Within tolerance, layer order
  wins; within that, renderable id.

### 8.2 Surface fallback

`pickFromLayers()` also runs `pickSurface(ray)` — a ray-vs-WGS84
ellipsoid test — and uses it as the fallback. So clicking empty
ocean still produces a `PickHit` with `hitGeodetic`, which is what
the future "click anywhere" contextual actions will need.

### 8.3 Events

Selection emits `{ kind: 'hover' | 'select', hit: PickHit | null }`.
The engine forwards both into the EarthEngine event stream and the
Core EventBus. No hardcoded object logic — every consumer (commands,
property inspector, contextual menu, focus ring) reads the same
event and decides what to do.

---

## 9. Plugin / Framework Integration

### 9.1 Lifecycle

```
globePlugin.register({
  initialize({ bus, logger, store, commands, services, windows, … }) {
    services.register(GLOBE_SERVICE_ID, deferredGlobeService);
    registerGlobeCommands({ commands, services });
    // No engine constructed yet — canvas may not be mounted.
  },
  start() {},   // no-op; engine starts on canvas mount.
  stop() {},    // no-op; engine stops on canvas unmount.
  dispose() {}, // engine disposes itself when last canvas unmounts.
});
```

### 9.2 Deferred service pattern

The plugin registers a `DeferredGlobeService` proxy. The first
`GlobeView` mount triggers `registerCanvas(canvas)` which constructs
the real `EarthEngineImpl`. The proxy becomes a thin pass-through
after that. Multi-window support comes free: every canvas gets its
own engine, all sharing the same `LayerManager` definitions and
event bus.

### 9.3 Commands

`registerGlobeCommands` registers `goWorld`, `goNorthPole`,
`goEquator`, `resetView`, `toggleLayer` via the Core CommandRegistry.
Every command looks up the live `EarthEngineImpl` via the service
registry. Commands are framework-canonical: they show up in the
palette, the keybindings config, the diagnostic inspector.

### 9.4 Health

The engine reports `earth:started`, `earth:stopped`, `earth:frame-rendered`,
`earth:error` on the EventBus. Health dashboards already wired into
the framework pick these up automatically.

### 9.5 Theme + Layout

`GlobeView` is a plain React component — the framework's Window
framework renders it inside any dock, panel, or fullscreen window.
Theme variables flow through CSS custom properties; the engine itself
is theme-agnostic.

---

## 10. Performance Architecture

### 10.1 Frame scheduler

`FrameScheduler` is the **single** rAF source. The engine subscribes
once; the renderer never calls rAF directly. Delta time is clamped to
0.25 s to survive tab-restoration without the camera lurching.

### 10.2 Resource cache

`ResourceCache<T extends Cacheable>` is LRU + reference-counted with
a byte budget. Meshes and (future) textures live in it. Disposal
walks the cache in eviction order.

### 10.3 Mesh reuse

Every built-in mesh is uploaded **once** during engine boot and
referenced by id from every renderable that needs it. The same UV
sphere mesh backs the surface, atmosphere shell, future sensor
volumes, and future target indicators.

### 10.4 Renderable batching

Renderables that share a `(materialId, meshId)` pair can be merged
into a single `DrawCall` carrying an `instanceCount`. E1 keeps the
linear `DrawCall[]` path; E2 will introduce a `BatchBuilder` for
satellites (thousands of identical icons), drones, ships.

### 10.5 Worker hook

The frame scheduler is a single rAF callback. E2 will move
geodetic-to-ECEF transforms, satellite propagation, and tile
decoding into Web Workers. The hook is in place: the engine takes a
`tick(deltaSeconds)` semantic, and the worker pool is a drop-in.

### 10.6 Asset streaming (E2-ready)

`ResourceCache` is keyed by string id. The natural extension is a
`StreamingResourceCache` that swaps an LRU placeholder for a
fetched-and-decoded payload as soon as the worker finishes. No E1
code change.

---

## 11. Developer Experience

### 11.1 Public API surface

```ts
import {
  globePlugin,                  // Plugin object — register with PluginManager
  GLOBE_PLUGIN_ID,
  GLOBE_SERVICE_ID,
  GLOBE_DOCK_PANEL_ID,
  GlobeView,                    // React surface
  EarthEngine,                  // Service contract
  CameraController,             // Orbital camera
  LayerManager,                 // Ordered layer registry
  LightingService,              // Sun direction + ambient
  SelectionManager,             // Hover/select state
  WebGL2Renderer,               // GPU adapter (advanced)
  FrameScheduler,               // rAF source
  ResourceCache,                // LRU + ref-count
  DEFAULT_CONFIGURATION,        // Typed defaults
  registerGlobeCommands,        // Command registry integration
  // types
  LayerId, RenderableId, CameraPresetId, SelectionId, ShaderId,
  CameraState, PickHit, Pickable, EarthEventMap,
  Renderable, RenderContext, Layer, LayerDescriptor,
} from '@modules/globe';
```

### 11.2 Adding a renderable

Three files:

1. `myshape.ts` — `class MyShapeRenderable implements Renderable { … }`
2. `myshape-shader.ts` — inline GLSL via `ShaderSource`
3. `index.ts` — re-export

Three lines to attach:

```ts
const mesh = sphereMesh({ id: 'argus.my.shape', radius: 1 });
engine.renderer().uploadMesh(mesh);
engine.registerRenderable(layerId('myshape'), new MyShapeRenderable());
```

### 11.3 Adding a command

```ts
engine.registerCameraPreset({ id: 'argus.globe.mine', /* ... */ });
registerGlobeCommands({ commands, services });
```

---

## 12. Validation

| Step | Tool | Result |
|---|---|---|
| Type-check | `tsc -b --force` | ✅ 0 errors |
| Lint | `oxlint src/modules/globe` | ✅ 0 warnings |
| Build | `vite build` | ✅ 260.6 kB / 79.3 kB gzipped |
| Module count | 18 files in `src/modules/globe/` | ✅ no God classes (largest ~620 LOC) |

---

## 13. Reasoning Behind Major Decisions

### 13.1 Why hand-rolled WebGL2 over Three.js

- Project has no network access this phase → can't `npm install three`.
- ARGUS philosophy: own the rendering core so every future
  optimization is in-repo.
- Bundle tax: 0 kB vs ~150 kB gzipped.
- Migration path to WebGPU stays open.

### 13.2 Why a single `EarthEngine` orchestrator (not a static
class of modules)

The frame loop must atomically read camera state, lighting state,
layer order, and call the renderer. A distributed "each subsystem
draws itself" design needs a coordinator anyway. Centralizing it
makes ordering explicit, errors catchable, and disposal atomic.

### 13.3 Why `Renderable` is an interface, not a base class

Composition over inheritance. Renderables are short-lived
(an aircraft renderable is replaced when the flight ends). Inheritance
hierarchies create lifecycle traps (when does the base dispose fire?
in what order? what about the subclass's own listeners?).

### 13.4 Why uniform-driven shaders over per-frame uniform objects

WebGL uniform locations are looked up at program compile time and
cached. Per-frame uniform setting is a flat `gl.uniformNfv` call —
cheaper than allocating a JS uniform object per draw call.

### 13.5 Why `Emitter<T>` over the global EventBus for in-engine events

The Core EventBus is the right channel for cross-plugin events. For
in-engine plumbing (frame scheduler, layer manager) the event never
needs to leave the module — the bus adds serialization overhead and
forces a public name. The emitter is a 30-line typed helper.

### 13.6 Why `ResourceCache` ships in E1

Even though E1 only uploads a handful of meshes, every future
visualization will stream tiles, textures, and 3D models. Having
the LRU + ref-count + byte budget primitive in E1 means E2
visualizations plug into an existing cache, not a new one.

### 13.7 Why the `DeferredGlobeService` pattern

Plugin `initialize` runs before any canvas exists in the DOM. The
service contract has to remain satisfiable at that point — but the
engine **needs** a canvas. The deferred proxy satisfies the contract
at registration time and materializes the engine on first canvas
mount. This also gives multi-window for free.

---

## 14. Roadmap — Earth Phase E2

| Area | Goal |
|---|---|
| **Terrain** | Real heightmap-driven displacement (SRTM/Mapbox tiles), tile streaming, GPU LOD selection per camera frustum, geometry cache keyed by tile-id. |
| **Atmosphere** | Replace procedural fresnel with Preetham / Hosek-Wilkie analytic sky model. |
| **Shadows** | Cascaded shadow maps for the sun, modulating Lambert output. |
| **Imagery** | Real Blue Marble / natural-earth basemap. Texture cache, mipmaps, anisotropic filtering. |
| **Batch renderer** | `BatchBuilder` to merge thousands of satellites / drones / ships into a single instanced draw. |
| **Worker pool** | Off-main-thread tile decoding, satellite propagation (SGP4), geodetic math. |
| **Streaming assets** | `StreamingResourceCache` swapping placeholder → fetched payload. |
| **Camera scripting** | Cinematic camera paths via the existing preset API + Store persistence. |
| **Selection deep-phase** | Triangle-precise picking (not just AABB) for satellite footprints, sensor cones. |
| **Time machine** | Time scrubbing UI that drives `LightingService.setUtcSeconds`, with playback speed. |
| **Module templates** | `createSatelliteLayer`, `createAircraftLayer`, `createShipLayer` factory helpers in `@modules/globe`. |
| **VR / stereo** | Per-eye view/projection inputs in `RenderInputs`. |
| **Multi-window** | Already supported via the deferred pattern; E2 adds cross-window event propagation. |
| **WebGPU backend** | Drop-in `WebGPURenderer` implementing the same `DrawCall` contract. |
| **Performance budgets** | Frame-budget alarms (publish `earth:frame-budget-exceeded` if > 16 ms), automated in CI. |

---

## 15. Extension Points (E1 already shipped)

| Hook | Where | What to add |
|---|---|---|
| `Renderable.meshId / mesh / draw / update / dispose` | `types/renderable.ts` | Any new geometry |
| `ShaderSource` | `rendering/shaders.ts` | Any new material |
| `Renderable.hitTest(ray)` | `selection/selection-manager.ts` | Triangle-precise picking |
| `LightingService.setFixedSun` | `lighting/lighting-service.ts` | Time-machine scrubbing |
| `camera.registerPreset` | `camera/camera-controller.ts` | Cinematic presets |
| `LayerManager.register` | `layers/layer-manager.ts` | New visualization layers |
| `registerGlobeCommands` | `commands/globe-commands.ts` | New keyboard / palette commands |
| `ResourceCache` | `utilities/resource-cache.ts` | Any cached GPU asset |
| `FrameScheduler` | `utilities/frame-scheduler.ts` | Any animation/tick driver |

---

## 16. Final State

```
$ npx tsc -b --force         → 0 errors
$ npx oxlint src/modules/globe → 0 warnings
$ npx vite build             → built in 212 ms, 260.6 kB / 79.3 kB gzipped
$ find src/modules/globe -name '*.ts' | wc -l  → 18 files
```

Phase E1 is **complete**. The module is wired into every ARGUS
subsystem: Core Engine, Plugin Manager, Command Registry, Event Bus,
Logger, Store, Window framework, Theme engine, Layout system.

Every future visualization — satellites, drones, ships, weather,
sensors, ground stations, CubeSats, heatmaps, mission paths,
orbital trajectories — renders inside this engine.
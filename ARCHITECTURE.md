# ARGUS Architecture

ARGUS is a React and TypeScript mission-control interface whose active Earth
renderer is CesiumJS. The application shell and simulation services are
registered through the ARGUS Core plugin system.

## Runtime flow

```mermaid
flowchart TD
  Main[main.tsx] --> Core[CoreEngine and framework plugins]
  Core --> App[React application shell]
  App --> Host[RenderHost]
  App --> HUD[MissionExperience]
  Host --> Globe[GlobeService]
  Globe --> Renderer[GlobeRendererService]
  Renderer --> Cesium[CesiumAdapter and Cesium Viewer]
  HUD --> Clock[SimulationClock]
  Clock --> Loop[SimulationLoop while running]
  Loop --> Events[orbit:simulation:time-changed]
  Events --> Bridge[BridgedEarthEngine]
  Bridge --> Lighting[LightingService]
  Lighting --> Renderer
  Renderer --> Cesium
```

## Application and renderer lifecycle

- `src/main.tsx` installs the CoreEngine, registers framework plugins, and
  mounts React.
- `src/app/bootstrap.ts` is the canonical framework plugin registry.
- `src/App.tsx` composes the shell, `RenderHost`, and `MissionExperience`.
- `RenderHost` attaches and detaches the renderer. Its effect must not depend
  on boot-phase state; phase changes must never recreate the Cesium Viewer.
- `globePlugin` creates the active bridged Earth engine after the renderer is
  ready. `GlobeRendererService` owns the renderer adapter.
- `src/core/rendering/CesiumAdapter.ts` is the only module that imports
  Cesium types. It owns Viewer creation, scene configuration, input, and
  destruction. Static scenes use Cesium request-render mode and the ARGUS
  simulation clock is the source of scene time.

`src/modules/globe/earth-engine.ts` and `src/modules/globe/GlobeView.tsx`
contain a separate WebGL2 engine/surface. The active application does not
mount that engine; do not describe it as the production Cesium renderer or
connect a second canvas without a deliberate architecture change.

## Simulation time and lighting

The Orbit plugin registers `SimulationClock` as
`ORBIT_TIME_SERVICE_ID`. It starts in real-time mode. A clock subscription
starts or stops `SimulationLoop`; the loop advances once per second only while
the clock is running. Scrubbing pauses the clock, while LIVE resets UTC to now,
restores 1× speed, and resumes it.

Clock changes publish `orbit:simulation:time-changed`. The bridged Earth
engine synchronizes `LightingService`, which updates the rendering adapter.
The Cesium adapter sets `viewer.clock.currentTime` and requests a scene render;
Cesium computes its globe illumination for that Julian date. This is a
simulation-time-driven day/night view, not a weather, cloud, or live-satellite
feed.

## Module boundaries

| Area | Responsibility |
| --- | --- |
| `src/core/` | CoreEngine, plugin services, events, commands, renderer contracts |
| `src/modules/globe/` | Globe service, camera/layer/lighting abstractions, geospatial primitives |
| `src/modules/orbit/` | Simulation clock and loop, object registry, propagation and coordinates |
| `src/components/` | Mission HUD and renderer host |
| `src/layout/`, `src/dock/`, `src/windows/` | Application shell and panel/window layout |
| `src/theme/`, `src/persistence/`, `src/notifications/` | Cross-cutting user experience services |

Plugins communicate through the Core service registry, typed event bus, and
command registry. React components bridge user actions to these services;
renderer lifecycle and scene state remain outside React rendering.

## Data and deployment

The visible mission targets and their status are demonstration data. ARGUS
does not currently ingest live satellite, aircraft, maritime, or weather data.
Cesium imagery is provided by the configured imagery provider and is not an
ARGUS-owned dataset.

Vite builds the static application into `dist/`. `wrangler.jsonc` configures
Cloudflare Workers Static Assets with SPA fallback. Do not add a server or
paid provider without a separate technical need and user approval.

## Guardrails

- Preserve the existing Cesium renderer and Viewer lifecycle.
- Keep Cesium imports inside `CesiumAdapter.ts`.
- Keep live-data claims tied to a real, attributed provider.
- Do not add continuous rendering or polling without measuring its cost.
- Update this document when active runtime flows or service ownership change.

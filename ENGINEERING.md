# ARGUS Engineering Notes

## Stack and validation

- React 19, TypeScript, Vite 8, CesiumJS, and CSS Modules.
- Cloudflare Workers Static Assets serves the Vite `dist/` output.
- `npm run build` runs `tsc -b` and the Vite production build.
- `npm run lint -- src` runs Oxlint over application source.
- There is currently no unit-test runner configured. Validate behavior in the
  browser and do not claim unit-test coverage that does not exist.

## Cesium renderer lifecycle

`RenderHost` attaches `GlobeRendererService`, awaits renderer initialization,
then binds `globePlugin` to the ready renderer. Cleanup releases the bridged
Earth engine and detaches the renderer. The host effect depends on stable
identity (`containerId`, `core`), not boot phase or ordinary HUD state. This
avoids destroying and recreating the Viewer during boot transitions.

`CesiumAdapter` owns the Viewer and the Cesium-specific scene operations.
It enables `requestRenderMode`, requests renders after explicit scene
mutations, and disables Cesium's independent clock animation so that the
ARGUS simulation clock is authoritative. The grid is built only when first
enabled; hover picking is throttled. Diagnostics polling is off in production
unless explicitly enabled.

The standalone `EarthEngineImpl` and `WebGL2Renderer` are separate exported
code, not the renderer mounted by the current application shell.

## Mission time

`SimulationClock` stores UTC milliseconds, pause state, and an acceleration
factor. The Orbit plugin registers the clock and a `SimulationLoop`. The loop
uses a one-second interval while the clock is active and is stopped when
paused. This keeps idle simulation work bounded while providing an update for
the UTC HUD and globe illumination.

`MissionExperience` subscribes to clock snapshots. Scrubbing the UTC range
sets the selected time and pauses playback; pause/resume and 1×/60×/3600×
controls operate on the same clock. LIVE sets UTC to the current wall clock,
restores 1×, and resumes. The bridge forwards time-change events through
`LightingService` to `CesiumAdapter`, which sets Cesium's `JulianDate` and
requests a render.

`SimulationClock.setTime` accepts finite epoch milliseconds, and speed must
be a finite, non-negative multiplier. Reverse playback is not currently
supported. Reset publishes a time-change event so consumers cannot retain a
stale scene time.

## Data integrity

Mission targets and their telemetry labels in the HUD are static
demonstrations. They are not produced by the simulation clock and must not be
presented as live satellite data. No external satellite, ADS-B, AIS, or
weather provider is currently integrated.

When adding a provider, use typed service boundaries, identify the source,
record freshness, handle network and parsing failures explicitly, and respect
the provider's terms and rate limits. Never place private provider keys in
browser code.

## Performance and accessibility

- Keep the planet as the primary viewport and avoid permanent dashboard
  clutter.
- Do not add a per-frame React update for renderer state.
- Prefer Cesium request renders for discrete scene changes.
- Keep expensive scene construction lazy and interaction picking bounded.
- Preserve reduced-motion handling, keyboard operation, semantic controls,
  and visible focus indicators.
- Report measured performance only. No baseline FPS or hardware-independent
  performance guarantee is currently recorded.

## Change checklist

1. Inspect the active service and lifecycle before changing renderer code.
2. Keep renderer cleanup and event subscriptions paired.
3. Run `npm run build`, `npm run lint -- src`, and `git diff --check`.
4. Verify user-facing behavior in the production preview when browser tools are
   available.
5. Update README and the handoff/status documents for meaningful changes.

# ARGUS Development Handoff

## Project

ARGUS is a React 19 / TypeScript geospatial mission-control interface. Its
active globe renderer is CesiumJS, deployed as static Vite assets on Cloudflare
Workers. Production: <https://argus.ditodileep.workers.dev/>.

Read [PROJECT_STATUS.md](./PROJECT_STATUS.md), [ROADMAP.md](./ROADMAP.md),
[ARCHITECTURE.md](./ARCHITECTURE.md), and [ENGINEERING.md](./ENGINEERING.md)
before making changes.

## Current work

- Branch: `feature/odyssey-mission-time` (based on pushed `main` at `26c017a`).
- Working-tree changes are not committed or pushed.
- M5 adds a shared `SimulationClock` UI and a one-second `SimulationLoop` while
  playback is active. The clock drives the Cesium JulianDate through the globe
  event bridge. Pause, scrub, 1×/60×/3600×, and LIVE reset were exercised in a
  production preview.
- README, architecture/engineering references, and the Odyssey tracking
  documents were updated for the current implementation.

## Commands

```powershell
npm run build
npm run lint -- src
npm run preview -- --host 127.0.0.1 --port 4177 --strictPort
```

The production-preview command above is for verification. Check that the port
is available before starting it; do not stop or interfere with unrelated
development servers.

## Fragile boundaries

- `RenderHost` must not depend on boot phase state; changing its effect
  dependencies can recreate the Cesium Viewer.
- Keep all Cesium imports inside `src/core/rendering/CesiumAdapter.ts`.
- The active renderer is `CesiumAdapter`; `EarthEngineImpl`/`WebGL2Renderer`
  are separate code and are not mounted by the current application.
- `SimulationClock` publishes time changes; the bridged globe updates
  `LightingService`, which updates Cesium. Do not add a competing wall-clock
  timer or mutate Cesium time directly from the HUD.
- Targets and telemetry shown by the HUD are static demonstrations. Do not
  describe them as live satellites.
- Do not push without explicit authorization. Do not add Copilot as a commit
  co-author or contributor.

## Next actions

1. Re-run build/lint and repeat browser checks after any source changes.
2. Verify the compact mobile card/control spacing at 390×844 and a short
   viewport; verify the Cesium viewer remains mounted while clock state changes.
3. Add focused clock tests if a test framework is introduced.
4. Measure renderer/UI performance on representative hardware; do not claim a
   numeric improvement without a baseline.
5. Validate solar positioning against reference cases, then begin a real,
   attributed TLE/SGP4 implementation.
6. Update status, roadmap, checklist, changelog, and this handoff after each
   meaningful implementation batch.

No live-data providers, measured FPS baseline, Cloudflare build result, or
production deployment for this branch have been verified.

# ARGUS Development Handoff

## Project

ARGUS is a React 19 / TypeScript geospatial mission-control interface. Its
active globe renderer is CesiumJS, deployed as static Vite assets on Cloudflare
Workers. Production: <https://argus.ditodileep.workers.dev/>.

Read [PROJECT_STATUS.md](./PROJECT_STATUS.md), [ROADMAP.md](./ROADMAP.md),
[ARCHITECTURE.md](./ARCHITECTURE.md), and [ENGINEERING.md](./ENGINEERING.md)
before making changes.

## Current work

- Branch: `main`.
- M5 adds a shared `SimulationClock` UI and a one-second `SimulationLoop` while
  playback is active. The clock drives the Cesium JulianDate through the globe
  event bridge. Pause, scrub, 1×/60×/3600×, and LIVE reset were exercised in a
  production preview.
- M3 fixes the solar right-ascension calculation and adds focused equinox and
  solstice reference tests. The model is approximate and only intended for
  visual lighting.
- Vitest covers solar references and mission-clock transitions, including
  pause/resume, accelerated stepping, scrub/reset, invalid input, and a
  zero-timestamp reset baseline.
- Simulation-loop tests verify idempotent interval start/stop, system priority
  order, clock advancement, and tick publication.
- Removed the status bar's perpetual dot pulse while preserving its static
  active-state glow. In the integrated browser, A/B profiling showed about
  4 FPS with the pulse and about 60 FPS with it disabled; after the fix, the
  warmed production preview remained at about 60 FPS with normal motion. Treat
  this as a browser-specific result, not a hardware-wide benchmark.
- M17 mobile usability changes are live on `main`: responsive header, scrollable
  mission sheet, 44px touch targets, and sidebar expansion reserved for mouse
  hover. Production browser checks covered six phone sizes, touch slider scrub
  to +8.25h, LIVE reset to 0, and sidebar tapping, with no overflow, console
  errors, or failed requests. Physical-device testing remains outstanding.
- Renderer initialization now handles React StrictMode's async setup/cleanup
  cycle without a stale Cesium mount error. A lifecycle regression test covers
  cancellation and confirms active mount failures still surface.
- The integrated browser reported `visibilityState: hidden`; its approximately
  2 FPS `requestAnimationFrame` result is background throttling, not a valid
  performance baseline. Do not treat it as a product measurement.
- `npm test`, `npm run build`, `npm run lint -- src`, and a clean npm 10.9.2
  install from the lockfile pass. The workspace dependencies were restored
  after a root `npm ci` collided with the user's running Vite server.
- README, changelog, roadmap, project status, and handoff describe the current
  verified behavior.

## Commands

```powershell
npm run build
npm run lint -- src
npm test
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
- The user authorized publishing verified changes to `main` for Cloudflare
  review. Verify the Cloudflare deployment after each source push and keep
  Copilot out of commit co-author/contributor attribution.

## Next actions

1. Verify the mobile experience on physical iOS and Android devices, then
   continue keyboard/accessibility checks.
2. Record a renderer/UI performance baseline in a visible foreground tab, then
   on representative desktop and mobile hardware. Hidden-tab animation-frame
   readings are throttled and invalid.
3. Resolve provider connectivity and CORS constraints before adding an
   attributed TLE/OMM and SGP4 integration; do not label demo targets as live.

No live-data providers or measured FPS baseline are available. Continue
verifying each Cloudflare deployment after future `main` pushes.

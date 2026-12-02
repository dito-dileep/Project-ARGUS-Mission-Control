# ARGUS Project Status

Updated: 2026-12-02

## Snapshot

- Package version: `0.0.0`
- Product state: functional but incomplete development build.
- Current branch: `main`
- Current milestones: M3 solar-position validation, M5 shared mission time,
  M17 mobile usability, and M1 renderer responsiveness.

## Working and verified

- React/TypeScript shell, Cesium globe, and Cloudflare static-assets build.
- Mission demonstration targets, camera focus, grid toggle, and LIVE reset.
- Shared UTC clock with pause/resume, scrub, and 1×/60×/3600× playback.
- Corrected solar right ascension; focused equinox and solstice direction tests
  pass. The model is approximate and intended for visual lighting only.
- Mission-clock tests cover pause/resume, accelerated stepping, scrub/reset,
  invalid input, and the zero-timestamp start edge case.
- Removed the only repeating status-dot pulse after a same-browser A/B profile
  showed an approximately 4 FPS idle cadence with it enabled and approximately
  60 FPS after disabling it. The fixed, warmed production preview measured
  approximately 60 FPS in the integrated browser; this is not a representative
  hardware baseline.
- Production build and source lint pass; production-preview browser checks
  exercised clock progression, pause, scrub, accelerated playback, LIVE reset,
  and mobile spacing.
- Responsive mobile layout was browser-verified at 320×568, 320×720, 360×640,
  360×800, 390×844, and 430×932. No horizontal overflow; measured touch
  targets were at least 44px. Touch scrubbing changed the offset to +8.25h and
  LIVE reset it to 0; the sidebar toggle also worked by touch.
- Production browser check reported no console errors or failed requests.
  These are browser-emulation results; physical iOS/Android testing is still
  outstanding.
- React StrictMode cleanup no longer races an in-progress Cesium mount. The
  development app reaches the ready state without the previous stale boot
  error; tests verify cancelled mounts are ignored while active mount failures
  still propagate.

## Incomplete / limitations

- Mission targets and status are demonstrations, not live orbital data.
- No live TLE/SGP4, satellite search/ground tracks, weather, aircraft, or AIS.
- The solar calculation is a simplified visual model, not an ephemeris for
  scientific or navigational use.
- Provider parsing tests and representative desktop/mobile FPS baselines are
  not yet available. The integrated browser session reported
  `visibilityState: hidden`, which throttles animation frames; that reading is
  not a valid foreground FPS baseline.
- Physical-device mobile testing has not been performed.
- The standalone WebGL2 engine is not the active application renderer.

## Deployment

- Production URL: https://argus.ditodileep.workers.dev/
- Hosting: Cloudflare Workers Static Assets using `dist/`.
- Application commit `55caa8e` is on `main` and verified live. The mobile
  layout has no horizontal overflow across six browser-emulated phone sizes,
  measured targets are at least 44px, touch scrubbing and LIVE reset work, and
  the browser check reported no console errors or failed requests. The prior
  warmed-browser FPS result remains a tool-specific measurement, not a
  representative hardware baseline.
- Renderer lifecycle fix `3975b5a` is on `main`; after the push, Cloudflare
  returned HTTP 200 and the production page loaded without browser errors.

## Validation

- `npm run build` — passed.
- `npm run lint -- src` — passed.
- `npm test` — solar, mission-clock, simulation-loop, and renderer lifecycle
  tests passed (11 tests).
- `npm ci` with npm 10.9.2 — passed in an isolated clean directory using the
  committed lockfile; the running local dev server held a native file open in
  the workspace, preventing an in-place clean install.
- `git diff --check` — passed after source and documentation updates.
- Cloudflare production browser check after `55caa8e` — mobile geometry passed
  at six sizes; 44px touch targets, slider scrub, LIVE reset, and sidebar tap
  passed; no console errors or failed requests.

See [ROADMAP.md](./ROADMAP.md) and [HANDOFF.md](./HANDOFF.md) for next steps.

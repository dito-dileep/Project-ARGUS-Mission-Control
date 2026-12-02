# ARGUS Project Status

Updated: 2026-12-02

## Snapshot

- Package version: `0.0.0`
- Product state: functional but incomplete development build.
- Current branch: `main`
- Current milestones: M3 solar-position validation and M5 shared mission time.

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
  mobile spacing, and page errors.

## Incomplete / limitations

- Mission targets and status are demonstrations, not live orbital data.
- No live TLE/SGP4, satellite search/ground tracks, weather, aircraft, or AIS.
- The solar calculation is a simplified visual model, not an ephemeris for
  scientific or navigational use.
- Provider parsing tests and representative desktop/mobile FPS baselines are
  not yet available.
- The standalone WebGL2 engine is not the active application renderer.

## Deployment

- Production URL: https://argus.ditodileep.workers.dev/
- Hosting: Cloudflare Workers Static Assets using `dist/`.
- Application commit `99b89eb` is on `main` and verified live: mission-time
  controls render, the status dot has no repeating animation, and the warmed
  production page measured about 60 FPS in the integrated browser. The
  browser check reported no console errors or failed requests.

## Validation

- `npm run build` — passed.
- `npm run lint -- src` — passed.
- `npm test` — solar, mission-clock, and simulation-loop tests passed
  (9 tests).
- `npm ci` with npm 10.9.2 — passed in an isolated clean directory using the
  committed lockfile; the running local dev server held a native file open in
  the workspace, preventing an in-place clean install.
- `git diff --check` — passed after source and documentation updates.
- Browser preview — clock and responsive controls passed; no page errors.
- Cloudflare production smoke check after `4e76264` — mission-time controls
  visible; corrected solar formula and zero-time reset guard present in the
  served bundle; no browser console errors or failed requests.

See [ROADMAP.md](./ROADMAP.md) and [HANDOFF.md](./HANDOFF.md) for next steps.

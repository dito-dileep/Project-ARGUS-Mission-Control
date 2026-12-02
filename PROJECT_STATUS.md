# ARGUS Project Status

Updated: 2026-12-02

## Snapshot

- Package version: `0.0.0`
- Product state: functional but incomplete development build.
- Current branch: `feature/odyssey-mission-time`
- Branch base / last known pushed commit: `26c017a` — `Polish mission interface and rendering performance`
- Current milestone: M5 mission time; shared playback controls are implemented.

## Working and verified

- React/TypeScript shell, Cesium globe, and Cloudflare static-assets build.
- Mission demonstration targets, camera focus, grid toggle, and LIVE reset.
- Shared UTC clock with pause/resume, scrub, and 1×/60×/3600× playback.
- Production build and source lint pass; production-preview browser checks
  exercised clock progression, pause, scrub, accelerated playback, LIVE reset,
  mobile spacing, and page errors.

## Incomplete / limitations

- Mission targets and status are demonstrations, not live orbital data.
- No live TLE/SGP4, satellite search/ground tracks, weather, aircraft, or AIS.
- Solar response is driven through Cesium's JulianDate but has not been
  independently validated against astronomical reference cases.
- No unit-test runner is configured; no measured FPS baseline is recorded.
- The standalone WebGL2 engine is not the active application renderer.

## Deployment

- Production URL: https://argus.ditodileep.workers.dev/
- Hosting: Cloudflare Workers Static Assets using `dist/`.
- The prior pushed `main` commit is `26c017a`; this feature branch has not been
  pushed or deployed. Cloudflare deployment status was not checked.

## Validation

- `npm run build` — passed.
- `npm run lint -- src` — passed.
- `git diff --check` — passed after source and documentation updates.
- Browser preview — clock and responsive controls passed; no page errors.

See [ROADMAP.md](./ROADMAP.md) and [HANDOFF.md](./HANDOFF.md) for next steps.

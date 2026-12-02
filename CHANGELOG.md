# Changelog

## Unreleased

- Made asynchronous Cesium startup safe during React StrictMode cleanup, so a
  cancelled mount cannot report a stale renderer as mounted. Active mount
  failures remain visible; regression tests cover both cases.
- Improved compact-screen navigation and mission controls with touch-sized
  targets, a scrollable mission sheet, and touch-safe sidebar behavior.
- Verified production browser layouts at six phone sizes (320×568 through
  430×932), including touch scrubbing and LIVE reset; physical devices remain
  untested.
- Removed the always-running status-dot pulse after a same-browser A/B profile
  tied it to an approximately 4 FPS idle cadence. The normal-motion production
  preview returned to approximately 60 FPS after warm-up; this is a
  tool-specific check, not a representative hardware benchmark.
- Corrected solar right ascension in the ECEF lighting calculation and added
  equinox/solstice reference tests with a Vitest test command.
- Added mission-clock tests for pause/resume, accelerated stepping, scrubbing,
  reset, and invalid inputs; preserved zero as a valid start timestamp.
- Added simulation-loop tests for idempotent interval lifecycle, priority
  ordering, clock stepping, and tick publication.
- Added one shared UTC mission clock with pause/resume, time scrubbing,
  accelerated playback, and reset-to-live controls.
- Connected clock lifecycle to the simulation loop; it now advances only
  while playback is active.
- Made the ARGUS clock authoritative for Cesium scene time.
- Updated architecture, engineering notes, roadmap, project status, and AI
  handoff to describe verified behavior and remaining work.

## 2026-12-02

- Polished the mission HUD, responsive status/navigation, and concise README.
- Reduced idle renderer work with request-render mode, lazy grid creation,
  throttled hover picking, and production diagnostics gating.
- Repaired the npm lockfile for clean installs in the earlier deployment fix.

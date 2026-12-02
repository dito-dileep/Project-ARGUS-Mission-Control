# ARGUS Roadmap

Status: `[ ]` not started · `[~]` in progress · `[x]` implemented and verified · `[!]` blocked.

## M1 — Performance and responsiveness

- [~] Demand-driven Cesium rendering, lazy grid creation, bounded hover picking,
  production diagnostics gating, and a static active-status glow are
  implemented and preview-checked. A same-browser A/B profile linked the
  always-running status-dot pulse to an approximately 4 FPS idle cadence;
  removing it returned the warmed preview to approximately 60 FPS. This is a
  tool-specific result, not a representative hardware baseline.
- [x] Cancelled Cesium mounts now remain safe across React StrictMode cleanup;
  regression tests verify cancellation and preserve active startup errors.
- [ ] Record representative desktop/mobile performance baselines.
- [ ] Audit major React render paths and long tasks.

## M2 — AURORA interface

- [~] Mission HUD, responsive layout, status bar, demo-data labeling, and UTC
  controls have been polished.
- [ ] Complete and verify inspector drag/resize, keyboard navigation, persisted
  sidebar state, and panel overlap management.

## M3 — Living Earth

- [~] Cesium illumination follows the shared mission UTC through JulianDate.
- [x] Validate the solar ECEF direction against equinox and solstice reference
  cases with focused automated tests. The simplified model remains intended
  for visualization, not scientific or navigational use.
- [ ] Evaluate licensed cloud imagery, atmosphere improvements, star catalog,
  Moon context, and optional idle-camera behavior.

## M4 — Satellite intelligence

- [ ] Select an attributed public TLE source and document terms/rate limits.
- [ ] Add robust TLE parsing and a validated SGP4 propagator.
- [ ] Implement scalable markers, search, inspector details, and ground tracks.
- [ ] Keep all unconnected targets clearly labeled as demonstrations.

## M5 — Mission time

- [x] One shared clock drives UTC display, scrub, pause/resume, 1×/60×/3600×
  playback, reset-to-live, and Cesium scene time. Browser-verified on the
  production build preview.
- [x] Focused tests cover pause/resume, accelerated stepping, scrub/reset, and
  invalid values, including a zero-timestamp reset baseline.
- [ ] Connect future propagation, ground tracks, and environmental layers to
  the same clock.

## M6–M11 — Intelligence and integrations

- [ ] Orbital analysis and pass prediction.
- [ ] Weather provider, forecasts, attribution, and freshness.
- [ ] Aircraft provider adapter and honest unavailable-data states.
- [ ] Maritime provider architecture; no fabricated live feed.
- [ ] Ground-station, infrastructure, drone, and IoT interfaces.
- [ ] Deterministic situational-awareness tools before optional AI providers.

## M12–M16 — Control, providers, diagnostics, persistence

- [~] Existing command palette and core commands are present.
- [ ] Add verified mission actions, provider abstractions, reliable diagnostics,
  and persistence for mission time/preferences as justified.
- [ ] Keep diagnostics truthful and gated in production.

## M17–M20 — Product quality, accessibility, security, deployment

- [~] Responsive HUD and reduced-motion behavior exist; continue cross-device
  keyboard and accessibility checks as features land.
- [x] Mobile navigation and mission controls use touch-sized targets and a
  scrollable compact-screen mission sheet. Browser-emulated layouts passed at
  six sizes from 320×568 to 430×932, including touch scrubbing and LIVE reset.
- [ ] Verify the mobile experience on physical iOS and Android devices.
- [ ] Review external inputs, storage, dependency advisories, and security
  boundaries before adding providers or server-side capabilities.
- [x] Vite/Cloudflare Workers Static Assets configuration is present.
- [x] Latest verified `main` application bundle was confirmed live at the
  Cloudflare production URL with no browser console errors.
- [ ] Verify each new production deployment from Cloudflare's build result.

## M21–M22 — Testing and handoff

- [~] Build, lint, production-preview browser checks, and handoff documents
  are maintained.
- [~] Vitest covers solar-position references, mission-clock transitions, and
  simulation-loop lifecycle; add provider parsing and further critical
  lifecycle regression tests.
- [ ] Keep screenshots, dependency attribution, and every feature status
  synchronized with verified behavior.

## Current priority

The shared mission clock and validated approximate solar direction are on
`main`, along with browser-verified compact-screen controls. Next, test on
physical mobile devices and collect a foreground performance baseline. The
available integrated browser tab was hidden and throttled `requestAnimationFrame`,
so its reading is not valid performance evidence. Then resolve provider
connectivity before implementing a small, genuinely sourced satellite catalog
slice with tested propagation rather than adding simulated feeds.

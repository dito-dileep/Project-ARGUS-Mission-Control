# Verification Checklist

Status: `[ ]` not done · `[~]` in progress · `[x]` verified.

## M5 — Mission time

- [x] Single clock drives UTC display and Cesium scene time.
- [x] Pause/resume starts and stops the simulation loop.
- [x] Scrubbing pauses at the selected UTC.
- [x] 1×/60×/3600× rates and LIVE reset work in browser preview.
- [x] Production build and Oxlint pass.
- [x] Mobile mission card and controls do not overlap at 390×844.
- [ ] Automated unit tests for clock transitions (test runner not configured).
- [ ] Verify clock changes do not recreate Cesium Viewer by an automated
  lifecycle regression test.

## Ongoing product quality

- [~] Performance improvements implemented; representative FPS/long-task
  baseline still needs measurement.
- [~] Responsive and reduced-motion UX; continue keyboard and screen-reader
  checks as features land.
- [ ] Live-provider security and rate-limit review before provider integration.
- [ ] Verify Cloudflare deployment for each release.

## Documentation and handoff

- [x] README, architecture, engineering, roadmap, status, handoff, changelog,
  decisions, AI rules, checklist, and session log updated for this milestone.

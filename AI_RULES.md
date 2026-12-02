# Instructions for Future ARGUS Coding Agents

1. Read `HANDOFF.md`, `PROJECT_STATUS.md`, `ROADMAP.md`,
   `ARCHITECTURE.md`, and `ENGINEERING.md` before implementation.
2. Inspect Git status and current branch; preserve user changes and work on a
   feature branch for substantial changes.
3. Preserve the active Cesium renderer and its single Viewer lifecycle. Do not
   add Cesium imports outside `src/core/rendering/CesiumAdapter.ts`.
4. Keep simulation time authoritative in `SimulationClock`; do not add a
   parallel timer for scene time.
5. Never present demonstration targets as live data. Attribute real providers
   and document freshness, limits, and errors.
6. Prefer small complete features with focused validation over many fake or
   unfinished modules.
7. Run `npm run build`, `npm run lint -- src`, and `git diff --check`. Browser
   test user-visible changes when browser tools are available.
8. Update README for user-facing changes and keep roadmap/status/handoff/
   changelog/checklist/session log factual.
9. Do not claim performance numbers, test coverage, security review, or
   production deployment unless actually measured or verified.
10. Do not commit secrets, force-push, or push without explicit authorization.
    Never list Copilot as a commit co-author or contributor.

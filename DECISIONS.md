# Technical Decisions

## Keep Cesium as the active globe renderer

- **Problem:** ARGUS needs a production-ready interactive 3D Earth and already
  has an established Cesium adapter.
- **Options:** Replace it with a different globe engine, or improve the current
  adapter.
- **Decision:** Preserve CesiumJS and keep Cesium-specific code inside
  `CesiumAdapter`.
- **Reason:** Avoid a disruptive renderer migration and preserve the existing
  globe lifecycle and deployment.
- **Consequences:** Renderer improvements and data layers must fit Cesium's
  scene model. The separate experimental WebGL2 engine is not the active
  product renderer.

## Use the ARGUS simulation clock as the mission-time authority

- **Problem:** The HUD changed Cesium's clock directly while the Orbit module
  had a separate, inactive simulation clock.
- **Options:** Keep the renderer-specific clock control, or connect UI,
  simulation, and globe lighting through the shared clock.
- **Decision:** `SimulationClock` owns mission UTC. Its loop advances at
  one-second intervals only while running; events update Cesium JulianDate.
- **Reason:** A single time source is required for future propagation and
  environmental layers, while a paused loop avoids unnecessary work.
- **Consequences:** New time consumers should subscribe to the simulation
  clock/events instead of adding independent timers. Cesium's own clock
  animation remains disabled.

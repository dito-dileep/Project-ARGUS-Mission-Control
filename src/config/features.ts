/**
 * Feature flags — central toggle for modules and capabilities.
 *
 * Every future module should expose its capability here so that
 * the shell can decide whether to render its navigation entry,
 * route, or panel without scattering boolean checks across the codebase.
 */

export interface FeatureFlags {
  /** Globe / interactive 3D Earth viewport. */
  readonly globe: boolean;
  /** Satellite tracking & telemetry. */
  readonly satellites: boolean;
  /** Aircraft (ADS-B) tracking. */
  readonly aircraft: boolean;
  /** Ship (AIS) tracking. */
  readonly ships: boolean;
  /** Weather systems / overlays. */
  readonly weather: boolean;
  /** Generic telemetry streams. */
  readonly telemetry: boolean;
  /** Local server / home-lab monitoring. */
  readonly server: boolean;
  /** Drone telemetry. */
  readonly drone: boolean;
  /** IoT / ESP32 sensor meshes. */
  readonly iot: boolean;
  /** AI / ML situational awareness. */
  readonly ai: boolean;
  /** Developer diagnostics overlay. */
  readonly diagnostics: boolean;
}

/**
 * v0.1 ships with every module disabled. Modules become enabled
 * independently in future versions.
 */
export const FEATURE_FLAGS: FeatureFlags = {
  globe: true,
  satellites: false,
  aircraft: false,
  ships: false,
  weather: false,
  telemetry: false,
  server: false,
  drone: false,
  iot: false,
  ai: false,
  diagnostics: false,
};
/**
 * EarthEngineConfiguration — declarative options for boot.
 *
 * Modules (satellites, aircraft, ships, weather) read configuration
 * through the engine's reactive store so changes propagate through
 * the same channel as everything else in ARGUS.
 */

import type { Vec3 } from '../math/vec3';

export interface RenderOptions {
  /** Anti-aliasing multiplier on the device pixel ratio. */
  readonly devicePixelRatioCap: number;
  /** Force a particular MSAA sample count (browser-dependent). */
  readonly msaaSamples: 1 | 2 | 4 | 8;
  /** Render-target background colour (RGBA 0–1). */
  readonly clearColor: readonly [number, number, number, number];
}

export interface CameraDefaults {
  /** Initial ECEF eye position. */
  readonly eyeEcef: Vec3;
  /** Initial look-at target. */
  readonly targetEcef: Vec3;
  /** Vertical FOV in radians. */
  readonly fovYRadians: number;
  /** Near plane in metres. */
  readonly nearMeters: number;
  /** Far plane in metres. */
  readonly farMeters: number;
}

export interface LightingDefaults {
  /** Direction to the sun in ECEF (unit length). Default: real-time sun. */
  readonly sunDirectionEcef: Vec3 | 'realtime';
  /** Ambient term (RGB 0–1). */
  readonly ambientColor: readonly [number, number, number];
  /** Ambient intensity scalar. */
  readonly ambientIntensity: number;
  /** Diffuse sun intensity scalar. */
  readonly sunIntensity: number;
}

export interface AtmosphereDefaults {
  readonly enabled: boolean;
  /** Rayleigh scattering scale 0–1. */
  readonly rayleigh: number;
  /** Mie scattering scale 0–1. */
  readonly mie: number;
  /** Atmosphere shell thickness factor. */
  readonly thickness: number;
}

export interface EarthEngineConfiguration {
  readonly render: RenderOptions;
  readonly camera: CameraDefaults;
  readonly lighting: LightingDefaults;
  readonly atmosphere: AtmosphereDefaults;
  /** Layer ids enabled at startup. */
  readonly startupLayers: ReadonlyArray<string>;
}

export const DEFAULT_CONFIGURATION: EarthEngineConfiguration = {
  render: {
    devicePixelRatioCap: 2,
    msaaSamples: 4,
    clearColor: [0, 0, 0, 1],
  },
  camera: {
    // 1 Earth radius above the equator at 0°E, looking down.
    eyeEcef: [7_378_137, 0, 0],
    targetEcef: [0, 0, 0],
    fovYRadians: Math.PI / 4,
    nearMeters: 100,
    farMeters: 50_000_000,
  },
  lighting: {
    sunDirectionEcef: 'realtime',
    ambientColor: [0.18, 0.22, 0.32],
    ambientIntensity: 0.35,
    sunIntensity: 1.0,
  },
  atmosphere: {
    enabled: true,
    rayleigh: 0.7,
    mie: 0.3,
    thickness: 1.0,
  },
  startupLayers: ['earth-surface', 'atmosphere', 'labels'],
};

/**
 * Deep-merge a user-supplied configuration onto the defaults.
 * Returns a fresh, fully-populated configuration.
 */
export function mergeConfiguration(
  base: EarthEngineConfiguration,
  patch: DeepPartial<EarthEngineConfiguration>,
): EarthEngineConfiguration {
  const renderPatch = patch.render ?? {};
  const cameraPatch = patch.camera ?? {};
  const lightingPatch = patch.lighting ?? {};
  const atmospherePatch = patch.atmosphere ?? {};
  return {
    render: {
      devicePixelRatioCap: renderPatch.devicePixelRatioCap ?? base.render.devicePixelRatioCap,
      msaaSamples: renderPatch.msaaSamples ?? base.render.msaaSamples,
      clearColor: (renderPatch.clearColor ?? base.render.clearColor) as EarthEngineConfiguration['render']['clearColor'],
    },
    camera: {
      eyeEcef: (cameraPatch.eyeEcef ?? base.camera.eyeEcef) as EarthEngineConfiguration['camera']['eyeEcef'],
      targetEcef: (cameraPatch.targetEcef ?? base.camera.targetEcef) as EarthEngineConfiguration['camera']['targetEcef'],
      fovYRadians: cameraPatch.fovYRadians ?? base.camera.fovYRadians,
      nearMeters: cameraPatch.nearMeters ?? base.camera.nearMeters,
      farMeters: cameraPatch.farMeters ?? base.camera.farMeters,
    },
    lighting: {
      sunDirectionEcef: lightingPatch.sunDirectionEcef ?? base.lighting.sunDirectionEcef,
      ambientColor: (lightingPatch.ambientColor ?? base.lighting.ambientColor) as EarthEngineConfiguration['lighting']['ambientColor'],
      ambientIntensity: lightingPatch.ambientIntensity ?? base.lighting.ambientIntensity,
      sunIntensity: lightingPatch.sunIntensity ?? base.lighting.sunIntensity,
    },
    atmosphere: {
      enabled: atmospherePatch.enabled ?? base.atmosphere.enabled,
      rayleigh: atmospherePatch.rayleigh ?? base.atmosphere.rayleigh,
      mie: atmospherePatch.mie ?? base.atmosphere.mie,
      thickness: atmospherePatch.thickness ?? base.atmosphere.thickness,
    },
    startupLayers: patch.startupLayers ?? base.startupLayers,
  };
}

export type DeepPartial<T> = {
  readonly [K in keyof T]?: T[K] extends ReadonlyArray<infer U>
    ? ReadonlyArray<U>
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

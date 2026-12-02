/**
 * Camera bridge — converts between Earth engine ECEF camera state
 * and the renderer's geographic ViewState contract.
 */

import type { ViewState } from '../../../core/rendering/RendererInterface';
import type { CameraInfo } from '../../../core/rendering/RendererInterface';
import { degreesFromRadians, ecefToGeodetic } from '../geo/wgs84';
import type { CameraPreset } from './presets';
import type { Vec3 } from '../math/vec3';

const DEFAULT_FOV_DEG = 60;

/** Convert an ECEF eye position to a renderer ViewState. */
export function ecefEyeToViewState(
  eyeEcef: Vec3,
  targetEcef: Vec3,
  currentTime: number,
  fovYRadians?: number,
): ViewState {
  const eye = ecefToGeodetic(eyeEcef);
  const target = ecefToGeodetic(targetEcef);
  return {
    currentTime,
    cameraPosition: [
      degreesFromRadians(eye.longitudeRadians),
      degreesFromRadians(eye.latitudeRadians),
      eye.heightMeters,
    ],
    cameraTarget: [
      degreesFromRadians(target.longitudeRadians),
      degreesFromRadians(target.latitudeRadians),
      target.heightMeters,
    ],
    fieldOfView: fovYRadians ? (fovYRadians * 180) / Math.PI : DEFAULT_FOV_DEG,
  };
}

/** Convert a camera preset to a renderer ViewState. */
export function presetToViewState(preset: CameraPreset, currentTime: number): ViewState {
  return ecefEyeToViewState(
    preset.eyeEcef,
    preset.targetEcef,
    currentTime,
    preset.fovYRadians,
  );
}

/** Build a CameraState-like snapshot from renderer telemetry. */
export function cameraInfoToDisplay(camera: CameraInfo): {
  latitude: number;
  longitude: number;
  altitude: number;
  heading: number;
  pitch: number;
  roll: number;
} {
  return {
    latitude: camera.latitude,
    longitude: camera.longitude,
    altitude: camera.height,
    heading: camera.heading,
    pitch: camera.pitch,
    roll: camera.roll,
  };
}

const PRESET_STORAGE_KEY = 'argus.globe.camera-presets';

export interface StoredCameraPreset {
  readonly id: string;
  readonly displayName: string;
  readonly viewState: ViewState;
  readonly savedAt: number;
}

/** Persist a named camera preset to localStorage. */
export function storeCameraPreset(id: string, displayName: string, viewState: ViewState): void {
  if (typeof localStorage === 'undefined') return;
  const existing = loadStoredPresets();
  const filtered = existing.filter((p) => p.id !== id);
  filtered.push({ id, displayName, viewState, savedAt: Date.now() });
  localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(filtered));
}

/** Load all stored camera presets. */
export function loadStoredPresets(): ReadonlyArray<StoredCameraPreset> {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as StoredCameraPreset[];
  } catch {
    return [];
  }
}

/** Load a single stored preset by id. */
export function loadStoredPreset(id: string): StoredCameraPreset | undefined {
  return loadStoredPresets().find((p) => p.id === id);
}

/** Default home view — mission control overview. */
export const HOME_VIEW: ViewState = {
  currentTime: Date.now(),
  cameraPosition: [0, 20, 15_000_000],
  fieldOfView: 60,
};

/** Focus Earth — closer equatorial view. */
export const FOCUS_EARTH_VIEW: ViewState = {
  currentTime: Date.now(),
  cameraPosition: [0, 0, 8_000_000],
  cameraTarget: [0, 0, 0],
  fieldOfView: 60,
};

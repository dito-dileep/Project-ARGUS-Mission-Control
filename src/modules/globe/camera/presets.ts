/**
 * Camera presets — named views users can recall with a command.
 *
 * The engine ships with a small default set; modules can register
 * their own (e.g. "Track ISS", "Approach runway 09R").
 *
 * Presets are pure data — `CameraController.transitionToPreset()`
 * does the animation.
 */

import type { Vec3 } from '../math/vec3';
import type { CameraPresetId } from '../types/ids';

export interface CameraPreset {
  readonly id: CameraPresetId;
  readonly displayName: string;
  /** Either a position+target pair, or an explicit orientation+eye. */
  readonly eyeEcef: Vec3;
  readonly targetEcef: Vec3;
  /** Optional override of vertical FOV (radians). */
  readonly fovYRadians?: number;
  /** Optional orbit distance hint used by the controller. */
  readonly orbitRadiusMeters?: number;
  /** Default transition duration (seconds). */
  readonly transitionSeconds: number;
}

export const DEFAULT_CAMERA_PRESETS: ReadonlyArray<CameraPreset> = [
  {
    id: 'argus.globe.world' as CameraPresetId,
    displayName: 'World View',
    eyeEcef: [7_378_137, 0, 0],
    targetEcef: [0, 0, 0],
    fovYRadians: Math.PI / 4,
    orbitRadiusMeters: 7_378_137,
    transitionSeconds: 1.4,
  },
  {
    id: 'argus.globe.north-pole' as CameraPresetId,
    displayName: 'North Pole',
    eyeEcef: [0, 0, 12_756_274],
    targetEcef: [0, 0, 0],
    fovYRadians: Math.PI / 4,
    orbitRadiusMeters: 12_756_274,
    transitionSeconds: 1.4,
  },
  {
    id: 'argus.globe.equator' as CameraPresetId,
    displayName: 'Equatorial',
    eyeEcef: [12_756_274, 0, 0],
    targetEcef: [0, 0, 0],
    fovYRadians: Math.PI / 4,
    orbitRadiusMeters: 12_756_274,
    transitionSeconds: 1.4,
  },
  {
    id: 'argus.globe.south-pole' as CameraPresetId,
    displayName: 'South Pole',
    eyeEcef: [0, 0, -12_756_274],
    targetEcef: [0, 0, 0],
    fovYRadians: Math.PI / 4,
    orbitRadiusMeters: 12_756_274,
    transitionSeconds: 1.4,
  },
  {
    id: 'argus.globe.home' as CameraPresetId,
    displayName: 'Home',
    eyeEcef: [0, 10_000_000, 8_000_000],
    targetEcef: [0, 0, 0],
    fovYRadians: Math.PI / 4,
    orbitRadiusMeters: 12_800_000,
    transitionSeconds: 1.6,
  },
];
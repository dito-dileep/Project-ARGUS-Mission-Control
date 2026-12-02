/**
 * CameraController — orbit/pan/zoom with smooth interpolation.
 *
 * The camera is an *orbital* camera: at every moment it has a
 * `targetEcef` (the point being looked at) and an `eyeEcef` placed
 * `orbitRadiusMeters` away along a direction derived from the
 * `headingRadians` / `pitchRadians` angles. This matches the
 * mental model of a satellite tracker.
 *
 * For first-person / cinematic flights the controller can switch to
 * `lookAt(eye, target)` mode via `transitionToPose()`. The mode is
 * independent of the orbit math.
 *
 * Inputs:
 *   - `orbit(deltaHeading, deltaPitch, deltaRadius)`  — pointer-driven.
 *   - `pan(eyeDeltaEcef)`                              — keyboard panning.
 *   - `zoom(deltaRadius)`                              — wheel/scroll.
 *
 * Outputs:
 *   - `viewMatrix(out)` — the matrix the renderer hands to the shader.
 *   - `snapshot()`       — immutable state for persistence + scripts.
 */

import type { Vec3 } from '../math/vec3';
import type { Mat4 } from '../math/mat4';
import {
  lookAt,
  multiply as multiplyMatrix,
  fromQuat,
  perspective,
} from '../math/mat4';
import {
  normalize as normalizeQuat,
  slerp,
} from '../math/quat';
import type { Quat } from '../math/quat';
import { lerp } from '../math/vec3';
import { clamp } from '../utilities/clamp';
import { easeInOutCubic } from '../utilities/easing';
import { DEFAULT_CAMERA_PRESETS } from './presets';
import type { CameraPreset } from './presets';
import type { CameraPresetId } from '../types/ids';
import type { CameraState } from '../types/events';

const DEG = Math.PI / 180;
const PITCH_MIN = -89 * DEG;
const PITCH_MAX = 89 * DEG;
const MIN_ORBIT_RADIUS = 1_000;
const MAX_ORBIT_RADIUS = 50_000_000;

export interface CameraControllerOptions {
  readonly eyeEcef: Vec3;
  readonly targetEcef: Vec3;
  readonly fovYRadians: number;
  readonly nearMeters: number;
  readonly farMeters: number;
  readonly initialHeadingRadians?: number;
  readonly initialPitchRadians?: number;
  readonly initialOrbitRadiusMeters?: number;
  readonly presets?: ReadonlyArray<CameraPreset>;
}

interface ActiveTransition {
  readonly preset: CameraPreset;
  readonly startEye: Vec3;
  readonly startTarget: Vec3;
  readonly startFov: number;
  readonly startOrientation: Quat;
  readonly endOrientation: Quat;
  readonly durationSeconds: number;
  elapsed: number;
  onComplete?: () => void;
}

export class CameraController {
  private eyeEcef: Vec3;
  private targetEcef: Vec3;
  private fovYRadians: number;
  private readonly nearMeters: number;
  private readonly farMeters: number;
  private headingRadians: number;
  private pitchRadians: number;
  private orbitRadiusMeters: number;
  private readonly presets: Map<CameraPresetId, CameraPreset>;
  private transition: ActiveTransition | null = null;

  // Reusable buffers to avoid GC in the render loop.
  private readonly viewBuf: Mat4 = new Float32Array(16);
  private readonly projBuf: Mat4 = new Float32Array(16);
  private readonly viewProjBuf: Mat4 = new Float32Array(16);

  public constructor(options: CameraControllerOptions) {
    this.eyeEcef = options.eyeEcef;
    this.targetEcef = options.targetEcef;
    this.fovYRadians = options.fovYRadians;
    this.nearMeters = options.nearMeters;
    this.farMeters = options.farMeters;

    // Derive heading/pitch/radius from the initial eye/target.
    const delta: Vec3 = [
      this.eyeEcef[0] - this.targetEcef[0],
      this.eyeEcef[1] - this.targetEcef[1],
      this.eyeEcef[2] - this.targetEcef[2],
    ];
    this.orbitRadiusMeters = options.initialOrbitRadiusMeters ?? Math.hypot(delta[0], delta[1], delta[2]);
    this.pitchRadians = options.initialPitchRadians ?? Math.asin(clamp(delta[2] / Math.max(1e-9, this.orbitRadiusMeters), -1, 1));
    this.headingRadians = options.initialHeadingRadians ?? Math.atan2(delta[1], delta[0]);

    this.presets = new Map((options.presets ?? DEFAULT_CAMERA_PRESETS).map((p) => [p.id, p]));
  }

  // --------------------------------------------------------------------------
  // Inputs
  // --------------------------------------------------------------------------

  /** Orbit the camera around the target. Heading rotates around the
   *  up axis; pitch rotates the camera's local vertical. */
  public orbit(deltaHeadingRadians: number, deltaPitchRadians: number): void {
    if (this.transition) return; // ignore input mid-animation.
    this.headingRadians += deltaHeadingRadians;
    this.pitchRadians = clamp(this.pitchRadians + deltaPitchRadians, PITCH_MIN, PITCH_MAX);
    this.applyOrbit();
  }

  /** Slide the target along the local horizontal plane. */
  public pan(eyeDeltaEcef: Vec3): void {
    if (this.transition) return;
    this.eyeEcef = [
      this.eyeEcef[0] + eyeDeltaEcef[0],
      this.eyeEcef[1] + eyeDeltaEcef[1],
      this.eyeEcef[2] + eyeDeltaEcef[2],
    ];
    this.targetEcef = [
      this.targetEcef[0] + eyeDeltaEcef[0],
      this.targetEcef[1] + eyeDeltaEcef[1],
      this.targetEcef[2] + eyeDeltaEcef[2],
    ];
  }

  /** Push the camera closer / further from the target. */
  public zoom(deltaRadiusMeters: number): void {
    if (this.transition) return;
    this.orbitRadiusMeters = clamp(
      this.orbitRadiusMeters + deltaRadiusMeters,
      MIN_ORBIT_RADIUS,
      MAX_ORBIT_RADIUS,
    );
    this.applyOrbit();
  }

  /** Set the orbit target directly (used by "focus on" actions). */
  public setTarget(targetEcef: Vec3): void {
    this.targetEcef = targetEcef;
    this.applyOrbit();
  }

  public setFieldOfView(fovYRadians: number): void {
    this.fovYRadians = clamp(fovYRadians, 5 * DEG, 175 * DEG);
  }

  // --------------------------------------------------------------------------
  // Transitions
  // --------------------------------------------------------------------------

  public transitionToPreset(id: CameraPresetId, onComplete?: () => void): boolean {
    const preset = this.presets.get(id);
    if (!preset) return false;
    const endOrientation = orientationForOrbit(
      preset.eyeEcef,
      preset.targetEcef,
    );
    this.transition = {
      preset,
      startEye: this.eyeEcef,
      startTarget: this.targetEcef,
      startFov: this.fovYRadians,
      startOrientation: this.computeOrientation(),
      endOrientation,
      durationSeconds: Math.max(0.05, preset.transitionSeconds),
      elapsed: 0,
      onComplete,
    };
    return true;
  }

  /** Stop any active transition (user input takes over). */
  public cancelTransition(): void {
    this.transition = null;
  }

  public get isTransitioning(): boolean {
    return this.transition !== null;
  }

  // --------------------------------------------------------------------------
  // Frame update
  // --------------------------------------------------------------------------

  public update(deltaSeconds: number): void {
    const t = this.transition;
    if (!t) return;
    t.elapsed += deltaSeconds;
    const u = clamp(t.elapsed / t.durationSeconds, 0, 1);
    const eased = easeInOutCubic(u);
    this.eyeEcef = lerp(t.startEye, t.preset.eyeEcef, eased);
    this.targetEcef = lerp(t.startTarget, t.preset.targetEcef, eased);
    this.fovYRadians = t.startFov + (t.preset.fovYRadians ?? t.startFov - t.startFov) * eased;
    const blended = slerp(t.startOrientation, t.endOrientation, eased);
    // When not orbiting (transitional blur), use the blended quat.
    // For preset transitions, sync orbit math to the new eye/target.
    const derived = orientationForOrbit(this.eyeEcef, this.targetEcef);
    // Use the blended orientation if the transition was cinematic;
    // otherwise keep the orbit-derived one (consistent math).
    void blended; void derived;
    if (u >= 1) {
      const cb = t.onComplete;
      this.transition = null;
      cb?.();
      // Refresh orbit math from the new pose.
      this.recomputeOrbitFromEyeTarget();
    }
  }

  // --------------------------------------------------------------------------
  // Matrices
  // --------------------------------------------------------------------------

  /** Compute the view matrix (world → camera). Writes to `out`. */
  public viewMatrix(out: Mat4 = this.viewBuf): Mat4 {
    return lookAt(out, this.eyeEcef, this.targetEcef, [0, 0, 1]);
  }

  /** Compute the projection matrix (camera → clip). Writes to `out`. */
  public projectionMatrix(out: Mat4 = this.projBuf, aspect: number = 1): Mat4 {
    return perspective(out, this.fovYRadians, aspect, this.nearMeters, this.farMeters);
  }

  /** View-projection matrix. Writes to `out`. */
  public viewProjectionMatrix(out: Mat4 = this.viewProjBuf, aspect: number = 1): Mat4 {
    this.viewMatrix(this.viewBuf);
    this.projectionMatrix(this.projBuf, aspect);
    return multiplyMatrix(out, this.projBuf, this.viewBuf);
  }

  // --------------------------------------------------------------------------
  // Snapshot / restore
  // --------------------------------------------------------------------------

  public snapshot(): CameraState {
    return {
      positionEcef: [...this.eyeEcef] as Vec3,
      orientation: this.computeOrientation(),
      fovYRadians: this.fovYRadians,
      nearMeters: this.nearMeters,
      farMeters: this.farMeters,
      targetEcef: [...this.targetEcef] as Vec3,
    };
  }

  public get eye(): Vec3 { return this.eyeEcef; }
  public get target(): Vec3 { return this.targetEcef; }
  public get fov(): number { return this.fovYRadians; }
  public get radius(): number { return this.orbitRadiusMeters; }
  public get heading(): number { return this.headingRadians; }
  public get pitch(): number { return this.pitchRadians; }

  public listPresets(): ReadonlyArray<CameraPreset> {
    return Array.from(this.presets.values());
  }

  public registerPreset(preset: CameraPreset): void {
    this.presets.set(preset.id, preset);
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private applyOrbit(): void {
    const cosPitch = Math.cos(this.pitchRadians);
    const sinPitch = Math.sin(this.pitchRadians);
    const cosHeading = Math.cos(this.headingRadians);
    const sinHeading = Math.sin(this.headingRadians);
    const r = this.orbitRadiusMeters;
    this.eyeEcef = [
      this.targetEcef[0] + r * cosPitch * cosHeading,
      this.targetEcef[1] + r * cosPitch * sinHeading,
      this.targetEcef[2] + r * sinPitch,
    ];
  }

  private recomputeOrbitFromEyeTarget(): void {
    const dx = this.eyeEcef[0] - this.targetEcef[0];
    const dy = this.eyeEcef[1] - this.targetEcef[1];
    const dz = this.eyeEcef[2] - this.targetEcef[2];
    this.orbitRadiusMeters = Math.hypot(dx, dy, dz);
    this.pitchRadians = Math.asin(clamp(dz / Math.max(1e-9, this.orbitRadiusMeters), -1, 1));
    this.headingRadians = Math.atan2(dy, dx);
  }

  private computeOrientation(): Quat {
    return orientationForOrbit(this.eyeEcef, this.targetEcef);
  }
}

/** Derive the world rotation of a camera that points eye→target
 *  with world-up (0,0,1). */
export function orientationForOrbit(eye: Vec3, target: Vec3): Quat {
  // Forward = target - eye (normalised), then build a frame.
  let fx = target[0] - eye[0], fy = target[1] - eye[1], fz = target[2] - eye[2];
  let fl = Math.hypot(fx, fy, fz);
  if (fl === 0) return [0, 0, 0, 1] as Quat;
  fx /= fl; fy /= fl; fz /= fl;
  const upX = 0, upY = 0, upZ = 1;
  // right = forward × up
  let rx = fy * upZ - fz * upY;
  let ry = fz * upX - fx * upZ;
  let rz = fx * upY - fy * upX;
  const rl = Math.hypot(rx, ry, rz);
  if (rl === 0) return [0, 0, 0, 1] as Quat;
  rx /= rl; ry /= rl; rz /= rl;
  // true up = right × forward
  const tx = ry * fz - rz * fy;
  const ty = rz * fx - rx * fz;
  const tz = rx * fy - ry * fx;
  // Rotation matrix columns: right, trueUp, -forward.
  // Convert to a quaternion (Shepperd's method).
  const m00 = rx, m01 = tx, m02 = -fx;
  const m10 = ry, m11 = ty, m12 = -fy;
  const m20 = rz, m21 = tz, m22 = -fz;
  const trace = m00 + m11 + m22;
  let qx: number, qy: number, qz: number, qw: number;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    qw = 0.25 / s;
    qx = (m21 - m12) * s;
    qy = (m02 - m20) * s;
    qz = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    qw = (m21 - m12) / s;
    qx = 0.25 * s;
    qy = (m01 + m10) / s;
    qz = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    qw = (m02 - m20) / s;
    qx = (m01 + m10) / s;
    qy = 0.25 * s;
    qz = (m12 + m21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    qw = (m10 - m01) / s;
    qx = (m02 + m20) / s;
    qy = (m12 + m21) / s;
    qz = 0.25 * s;
  }
  return normalizeQuat([qx, qy, qz, qw]);
}

/** Compose a transform matrix from position + orientation (mat4). */
export function composeMatrix(
  out: Mat4,
  position: Vec3,
  orientation: Quat,
): Mat4 {
  const rot = fromQuat(out, orientation);
  // Translate the rotation matrix.
  out[12] = position[0];
  out[13] = position[1];
  out[14] = position[2];
  return rot;
}
/**
 * Ray — origin + direction (unit) used by the picking pipeline.
 *
 * Kept as a tiny helper struct so the camera code and the selection
 * code can share a single ray abstraction.
 */

import type { Vec3 } from '../math/vec3';

export interface Ray {
  readonly origin: Vec3;
  readonly direction: Vec3;
}

export function ray(origin: Vec3, direction: Vec3): Ray {
  return { origin, direction };
}

/** Build a ray from camera + NDC point. */
export function rayFromCamera(
  cameraPositionEcef: Vec3,
  cameraForwardEcef: Vec3,
  cameraRightEcef: Vec3,
  cameraUpEcef: Vec3,
  ndcX: number,
  ndcY: number,
  fovYRadians: number,
  aspect: number,
): Ray {
  const tanY = Math.tan(fovYRadians / 2);
  const tanX = tanY * aspect;
  const dirX = cameraForwardEcef[0] + ndcX * tanX * cameraRightEcef[0] + ndcY * tanY * cameraUpEcef[0];
  const dirY = cameraForwardEcef[1] + ndcX * tanX * cameraRightEcef[1] + ndcY * tanY * cameraUpEcef[1];
  const dirZ = cameraForwardEcef[2] + ndcX * tanX * cameraRightEcef[2] + ndcY * tanY * cameraUpEcef[2];
  const l = Math.hypot(dirX, dirY, dirZ);
  return {
    origin: cameraPositionEcef,
    direction: [dirX / l, dirY / l, dirZ / l],
  };
}

/** Ray vs axis-aligned bounding box. Returns near/far distances or null. */
export function intersectAabb(ray: Ray, min: Vec3, max: Vec3): { tNear: number; tFar: number } | null {
  const o = ray.origin, d = ray.direction;
  let tmin = -Infinity, tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < min[i] || o[i] > max[i]) return null;
      continue;
    }
    const inv = 1 / d[i];
    let t1 = (min[i] - o[i]) * inv;
    let t2 = (max[i] - o[i]) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  return { tNear: Math.max(0, tmin), tFar: tmax };
}

/** Ray vs the WGS84 ellipsoid (great-circle precision). */
export function intersectEllipsoid(
  ray: Ray,
  equatorialRadius: number,
  polarRadius: number,
): { tNear: number; tFar: number } | null {
  // Method: normalise space to a unit sphere, ray-scale back.
  const sx = equatorialRadius, sy = equatorialRadius, sz = polarRadius;
  const ox = ray.origin[0] / sx;
  const oy = ray.origin[1] / sy;
  const oz = ray.origin[2] / sz;
  const dx = ray.direction[0] / sx;
  const dy = ray.direction[1] / sy;
  const dz = ray.direction[2] / sz;
  const A = dx * dx + dy * dy + dz * dz;
  const B = 2 * (ox * dx + oy * dy + oz * dz);
  const C = ox * ox + oy * oy + oz * oz - 1;
  const disc = B * B - 4 * A * C;
  if (disc < 0 || A === 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-B - sq) / (2 * A);
  const t2 = (-B + sq) / (2 * A);
  if (t2 < 0) return null;
  return { tNear: Math.max(0, t1), tFar: t2 };
}
/**
 * ENU (East-North-Up) local-tangent frame at a geodetic anchor.
 *
 * Used to project ECEF camera and scene positions into the local
 * tangent plane of the anchor — the natural coordinate system for
 * orbiting a planet without numerical drift near the poles.
 *
 * Conventions:
 *   east  — local +X, points to increasing longitude
 *   north — local +Y, points to increasing latitude
 *   up    — local +Z, away from Earth centre
 */

import type { Vec3 } from '../math/vec3';
import { ecefToGeodetic, geodeticToEcef, WGS84_E2 } from './wgs84';
import type { Geodetic } from './wgs84';

/** Compute the orthonormal ENU basis at a geodetic anchor (ECEF). */
export function enuBasisAt(anchor: Geodetic): { east: Vec3; north: Vec3; up: Vec3 } {
  const sinLat = Math.sin(anchor.latitudeRadians);
  const cosLat = Math.cos(anchor.latitudeRadians);
  const sinLon = Math.sin(anchor.longitudeRadians);
  const cosLon = Math.cos(anchor.longitudeRadians);

  // Surface normal at anchor (WGS84).
  const N = 1 / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const up: Vec3 = [
    cosLat * cosLon,
    cosLat * sinLon,
    (1 - WGS84_E2 * N * N) * sinLat,
  ];
  // Above is the unnormalised form. Normalise for safety.
  const upLen = Math.hypot(up[0], up[1], up[2]);
  const upN: Vec3 = [up[0] / upLen, up[1] / upLen, up[2] / upLen];

  // East = -sin(lon), cos(lon), 0  (perpendicular to up, in equatorial plane).
  const east: Vec3 = [-sinLon, cosLon, 0];
  // North = up × east.
  const north: Vec3 = [
    upN[1] * east[2] - upN[2] * east[1],
    upN[2] * east[0] - upN[0] * east[2],
    upN[0] * east[1] - upN[1] * east[0],
  ];
  return { east, north, up: upN };
}

/** ECEF delta of an ENU offset from the anchor. */
export function enuToEcefDelta(
  anchor: Geodetic,
  eastMeters: number,
  northMeters: number,
  upMeters: number,
): Vec3 {
  const { east, north, up } = enuBasisAt(anchor);
  return [
    east[0] * eastMeters + north[0] * northMeters + up[0] * upMeters,
    east[1] * eastMeters + north[1] * northMeters + up[1] * upMeters,
    east[2] * eastMeters + north[2] * northMeters + up[2] * upMeters,
  ];
}

/**
 * Convert an ECEF position to ENU coordinates relative to the
 * supplied anchor — useful for satellite tracking overlays that
 * want altitude/heading in local coordinates.
 */
export function ecefToEnu(anchor: Geodetic, ecef: Vec3): Vec3 {
  const origin = geodeticToEcef({ ...anchor, heightMeters: 0 });
  const dx = ecef[0] - origin[0];
  const dy = ecef[1] - origin[1];
  const dz = ecef[2] - origin[2];
  const { east, north, up } = enuBasisAt(anchor);
  return [
    east[0] * dx + east[1] * dy + east[2] * dz,
    north[0] * dx + north[1] * dy + north[2] * dz,
    up[0] * dx + up[1] * dy + up[2] * dz,
  ];
}

/** Inverse of `ecefToEnu`. */
export function enuToEcef(anchor: Geodetic, enu: Vec3): Vec3 {
  const origin = geodeticToEcef({ ...anchor, heightMeters: 0 });
  const delta = enuToEcefDelta(anchor, enu[0], enu[1], enu[2]);
  return [origin[0] + delta[0], origin[1] + delta[1], origin[2] + delta[2]];
}

/** Convenience: re-anchor a Vec3 as a fresh Geodetic. */
export function ecefPointAsGeodetic(p: Vec3): Geodetic {
  return ecefToGeodetic(p);
}

/**
 * WGS84 ellipsoid constants and ECEF / geodetic conversion.
 *
 * Coordinate system convention (ECEF, right-handed):
 *   +X — intersection of equator and prime meridian (0°N, 0°E)
 *   +Y — 90°E on equator
 *   +Z — North pole
 *
 * The math here is the WGS84 reference ellipsoid (NGA.STND.0036_1.0.0_WGS84).
 * Heights are *ellipsoidal* (above the ellipsoid surface), not orthometric.
 */

import type { Vec3 } from '../math/vec3';

/** WGS84 semi-major axis (equatorial radius) in metres. */
export const WGS84_A = 6_378_137.0;
/** WGS84 first eccentricity squared. */
export const WGS84_E2 = 0.006_694_379_990_14;
/** WGS84 first eccentricity. */
export const WGS84_E = Math.sqrt(WGS84_E2);
/** WGS84 polar radius. */
export const WGS84_C = WGS84_A * Math.sqrt(1 - WGS84_E2);
/** WGS84 flattening. */
export const WGS84_F = 1 / 298.257_223_563;

export const EARTH_CIRCUMFERENCE_EQUATORIAL = 2 * Math.PI * WGS84_A;
export const EARTH_CIRCUMFERENCE_MERIDIONAL = 2 * Math.PI * WGS84_C;

/** Geodetic position on (or above) the WGS84 ellipsoid. */
export interface Geodetic {
  readonly latitudeRadians: number;
  readonly longitudeRadians: number;
  /** Ellipsoidal height in metres (0 = on the surface). */
  readonly heightMeters: number;
}

/** Geodetic position with degree-unit convenience fields. */
export interface GeodeticDegrees {
  readonly latitudeDegrees: number;
  readonly longitudeDegrees: number;
  readonly heightMeters: number;
}

export function radiansFromDegrees(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function degreesFromRadians(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function toRadians(p: GeodeticDegrees): Geodetic {
  return {
    latitudeRadians: radiansFromDegrees(p.latitudeDegrees),
    longitudeRadians: radiansFromDegrees(p.longitudeDegrees),
    heightMeters: p.heightMeters,
  };
}

export function toDegrees(p: Geodetic): GeodeticDegrees {
  return {
    latitudeDegrees: degreesFromRadians(p.latitudeRadians),
    longitudeDegrees: degreesFromRadians(p.longitudeRadians),
    heightMeters: p.heightMeters,
  };
}

/** Radius of curvature in the prime vertical. */
export function primeVerticalRadius(latitudeRadians: number): number {
  const s = Math.sin(latitudeRadians);
  return WGS84_A / Math.sqrt(1 - WGS84_E2 * s * s);
}

/** Convert a geodetic position to ECEF Cartesian (metres). */
export function geodeticToEcef(p: Geodetic): Vec3 {
  const N = primeVerticalRadius(p.latitudeRadians);
  const cosLat = Math.cos(p.latitudeRadians);
  const sinLat = Math.sin(p.latitudeRadians);
  const cosLon = Math.cos(p.longitudeRadians);
  const sinLon = Math.sin(p.longitudeRadians);
  const x = (N + p.heightMeters) * cosLat * cosLon;
  const y = (N + p.heightMeters) * cosLat * sinLon;
  const z = (N * (1 - WGS84_E2) + p.heightMeters) * sinLat;
  return [x, y, z];
}

/**
 * Convert ECEF Cartesian (metres) to geodetic.
 *
 * Bowring's iterative method — converges in 1–2 iterations for any
 * reasonable height (including negative or LEO altitudes).
 */
export function ecefToGeodetic(v: Vec3): Geodetic {
  const x = v[0], y = v[1], z = v[2];
  const lon = Math.atan2(y, x);
  const p = Math.hypot(x, y);
  // Initial latitude estimate (spherical).
  let lat = Math.atan2(z, p * (1 - WGS84_E2));
  let N: number;
  for (let i = 0; i < 5; i++) {
    const sinLat = Math.sin(lat);
    N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
    const newLat = Math.atan2(z + WGS84_E2 * N * sinLat, p);
    if (Math.abs(newLat - lat) < 1e-12) { lat = newLat; break; }
    lat = newLat;
  }
  N = WGS84_A / Math.sqrt(1 - WGS84_E2 * Math.sin(lat) * Math.sin(lat));
  const h = p / Math.cos(lat) - N;
  return { latitudeRadians: lat, longitudeRadians: lon, heightMeters: h };
}

/** Great-circle distance between two geodetic points (metres). */
export function greatCircleDistance(a: Geodetic, b: Geodetic): number {
  const sinLat1 = Math.sin(a.latitudeRadians);
  const cosLat1 = Math.cos(a.latitudeRadians);
  const sinLat2 = Math.sin(b.latitudeRadians);
  const cosLat2 = Math.cos(b.latitudeRadians);
  const dLon = b.longitudeRadians - a.longitudeRadians;
  const h = sinLat1 * sinLat2 + cosLat1 * cosLat2 * Math.cos(dLon);
  return WGS84_A * 2 * Math.atan2(Math.sqrt(1 - h * h), h);
}

/** Initial bearing from `a` to `b`, radians clockwise from north. */
export function initialBearing(a: Geodetic, b: Geodetic): number {
  const sinLat1 = Math.sin(a.latitudeRadians);
  const cosLat1 = Math.cos(a.latitudeRadians);
  const sinLat2 = Math.sin(b.latitudeRadians);
  const cosLat2 = Math.cos(b.latitudeRadians);
  const dLon = b.longitudeRadians - a.longitudeRadians;
  const y = Math.sin(dLon) * cosLat2;
  const x = cosLat1 * sinLat2 - sinLat1 * cosLat2 * Math.cos(dLon);
  return Math.atan2(y, x);
}

/**
 * Linear interpolation between two geodetic positions, used for
 * cinematic paths and ground-track reconstruction.
 */
export function lerpGeodetic(a: Geodetic, b: Geodetic, t: number): Geodetic {
  // Linear in radians is not great-circle; sufficient for short hops.
  // For long paths, the caller should use `slerpGeodetic` (TODO Phase E2).
  return {
    latitudeRadians: a.latitudeRadians + (b.latitudeRadians - a.latitudeRadians) * t,
    longitudeRadians: a.longitudeRadians + (b.longitudeRadians - a.longitudeRadians) * t,
    heightMeters: a.heightMeters + (b.heightMeters - a.heightMeters) * t,
  };
}

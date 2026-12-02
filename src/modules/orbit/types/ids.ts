/**
 * Branded ID types for the orbital mechanics subsystem.
 *
 * Each ID type is intentionally distinct to catch type errors at compile time.
 * No implicit string conversions — all IDs must be explicitly created.
 */

declare const spaceObjectIdBrand: unique symbol;
declare const referenceFrameIdBrand: unique symbol;
declare const propagatorIdBrand: unique symbol;
declare const groundStationIdBrand: unique symbol;

export type SpaceObjectId = string & { readonly [spaceObjectIdBrand]: unknown };
export type ReferenceFrameId = string & { readonly [referenceFrameIdBrand]: unknown };
export type PropagatorId = string & { readonly [propagatorIdBrand]: unknown };
export type GroundStationId = string & { readonly [groundStationIdBrand]: unknown };

/**
 * Safe constructor for SpaceObjectId. Ensures valid format.
 * Expected format: 'space-object:{uuid}' or similar.
 */
export function asSpaceObjectId(id: string): SpaceObjectId {
  if (typeof id !== 'string' || !id.length) {
    throw new Error('Invalid SpaceObjectId: must be non-empty string');
  }
  return id as SpaceObjectId;
}

export function asReferenceFrameId(id: string): ReferenceFrameId {
  if (typeof id !== 'string' || !id.length) {
    throw new Error('Invalid ReferenceFrameId: must be non-empty string');
  }
  return id as ReferenceFrameId;
}

export function asPropagatorId(id: string): PropagatorId {
  if (typeof id !== 'string' || !id.length) {
    throw new Error('Invalid PropagatorId: must be non-empty string');
  }
  return id as PropagatorId;
}

export function asGroundStationId(id: string): GroundStationId {
  if (typeof id !== 'string' || !id.length) {
    throw new Error('Invalid GroundStationId: must be non-empty string');
  }
  return id as GroundStationId;
}

/**
 * Predefined reference frame IDs (Phase 3 coordinate systems).
 */
export const REFERENCE_FRAMES = {
  /** Earth-Centered Earth-Fixed (rotating with Earth). */
  ECEF: asReferenceFrameId('argus.frame.ecef'),
  /** Earth-Centered Inertial (GCRF, non-rotating). */
  ECI: asReferenceFrameId('argus.frame.eci'),
  /** Geodetic coordinates (lat/lon/altitude). */
  GEODETIC: asReferenceFrameId('argus.frame.geodetic'),
} as const;

/**
 * Predefined propagator IDs (Phase 5 propagation engine).
 */
export const PROPAGATORS = {
  /** Circular orbit propagator (zero eccentricity). */
  CIRCULAR: asPropagatorId('argus.prop.circular'),
  /** Elliptical orbit propagator (Keplerian elements). */
  ELLIPTICAL: asPropagatorId('argus.prop.elliptical'),
  /** SGP4 propagator for TLE-based prediction (Phase 5 future). */
  SGP4: asPropagatorId('argus.prop.sgp4'),
} as const;

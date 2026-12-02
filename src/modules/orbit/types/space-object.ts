/**
 * SpaceObject — generic model for every object that can exist in space.
 *
 * The system intentionally treats this as a domain model rather than a
 * rendering model. Objects may represent satellites, stations, planets,
 * moons, launch vehicles, or future ARGUS spacecraft without any hardcoded
 * assumptions about their behavior. The architecture keeps identity,
 * spatial state, lifecycle, health, and metadata separated so the model can
 * evolve without breaking existing consumers.
 */

import type { SpaceObjectId, ReferenceFrameId, PropagatorId } from './ids';

/**
 * Classification of space objects. Extensible enum.
 */
export const SPACE_OBJECT_CLASSIFICATIONS = {
  SATELLITE: 'satellite',
  SPACE_STATION: 'space-station',
  CUBESAT: 'cubesat',
  PLANET: 'planet',
  MOON: 'moon',
  LAUNCH_VEHICLE: 'launch-vehicle',
  GROUND_STATION: 'ground-station',
  DEBRIS: 'debris',
  ARGUS_SPACECRAFT: 'argus-spacecraft',
  UNKNOWN_OBJECT: 'unknown-object',
  EXPERIMENTAL_VEHICLE: 'experimental-vehicle',
  ASTEROID: 'asteroid',
} as const;

export type SpaceObjectClassification =
  (typeof SPACE_OBJECT_CLASSIFICATIONS)[keyof typeof SPACE_OBJECT_CLASSIFICATIONS];

/**
 * Orbital elements (Keplerian). Used for circular and elliptical orbits.
 */
export interface OrbitalElements {
  readonly a: number;
  readonly e: number;
  readonly i: number;
  readonly Ω: number;
  readonly ω: number;
  readonly M: number;
  readonly epoch: number;
}

/**
 * Generic 3D point. Used for positions and vectors in any coordinate frame.
 */
export interface Cartesian3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Position and velocity in 3D space.
 */
export interface StateVector {
  readonly position: Cartesian3D;
  readonly velocity: Cartesian3D;
}

/**
 * Spatial state separated from identity so position and motion can evolve
 * independently from the object descriptor.
 */
export interface SpatialState {
  readonly position: Cartesian3D;
  readonly velocity: Cartesian3D;
  readonly orientation: {
    readonly roll: number;
    readonly pitch: number;
    readonly yaw: number;
  };
  readonly referenceFrame: ReferenceFrameId;
  readonly simulationTime: number;
  readonly covariance?: ReadonlyArray<number>;
}

/**
 * Health state of an object (operational, degraded, defunct, etc).
 */
export const HEALTH_STATES = {
  OPERATIONAL: 'operational',
  DEGRADED: 'degraded',
  CONTINGENCY: 'contingency',
  DEFUNCT: 'defunct',
  UNKNOWN: 'unknown',
} as const;

export type HealthState = (typeof HEALTH_STATES)[keyof typeof HEALTH_STATES];

/**
 * Component-level health statuses. This keeps health architecture explicit
 * without forcing a specific implementation strategy.
 */
export const HEALTH_COMPONENT_STATES = {
  NOMINAL: 'nominal',
  DEGRADED: 'degraded',
  OFFLINE: 'offline',
  UNKNOWN: 'unknown',
} as const;

export type HealthComponentState =
  (typeof HEALTH_COMPONENT_STATES)[keyof typeof HEALTH_COMPONENT_STATES];

export interface SpaceObjectHealth {
  readonly power: HealthComponentState;
  readonly communications: HealthComponentState;
  readonly navigation: HealthComponentState;
  readonly payload: HealthComponentState;
  readonly thermal: HealthComponentState;
  readonly overall: HealthState;
}

/**
 * Lifecycle states for a space object.
 */
export type SpaceObjectLifecycleState =
  | 'created'
  | 'initializing'
  | 'ready'
  | 'active'
  | 'inactive'
  | 'lost'
  | 'destroyed'
  | 'archived';

/**
 * Operational status for an object. This is distinct from lifecycle state.
 */
export type SpaceObjectStatus =
  | 'nominal'
  | 'standby'
  | 'degraded'
  | 'maintenance'
  | 'critical'
  | 'offline';

/**
 * Identity metadata for a space object. These fields are strongly typed so
 * modules can query and filter objects without relying on free-form strings.
 */
export interface SpaceObjectIdentity {
  readonly displayName: string;
  readonly internalName: string;
  readonly owner: string;
  readonly operator?: string;
  readonly country?: string;
  readonly mission?: string;
  readonly description?: string;
  readonly tags: ReadonlyArray<string>;
  readonly version: string;
}

/**
 * Ownership and operational context.
 */
export interface OwnershipMetadata {
  readonly owner: string;
  readonly launchDate?: number;
  readonly decommissionDate?: number;
  readonly tags: ReadonlyArray<string>;
}

/**
 * Visual representation metadata (no rendering, but describes intent).
 */
export interface VisualMetadata {
  readonly color?: string;
  readonly shape?: 'sphere' | 'cylinder' | 'cone' | 'box' | 'custom';
  readonly size?: number;
  readonly modelUrl?: string;
  readonly iconUrl?: string;
}

/**
 * Telemetry subscription (placeholder for future integrations).
 */
export interface TelemetrySubscription {
  readonly channel: string;
  readonly sampleRateMs: number;
  readonly archiveDepthDays?: number;
}

/**
 * Core SpaceObject interface — every orbital entity conforms to this.
 */
export interface SpaceObject {
  readonly id: SpaceObjectId;
  readonly classification: SpaceObjectClassification;
  readonly identity: SpaceObjectIdentity;
  readonly spatialState: SpatialState;
  readonly lifecycleState: SpaceObjectLifecycleState;
  readonly status: SpaceObjectStatus;
  readonly referenceFrame: ReferenceFrameId;
  readonly orbitalElements?: OrbitalElements;
  readonly stateVector?: StateVector;
  readonly propagatorId?: PropagatorId;
  readonly health: SpaceObjectHealth;
  readonly ownership: OwnershipMetadata;
  readonly visualMetadata: VisualMetadata;
  readonly telemetrySubscriptions: ReadonlyArray<TelemetrySubscription>;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly metadata: Record<string, unknown>;
}

/**
 * Mutable builder for SpaceObject creation.
 */
export interface SpaceObjectBuilder {
  id: SpaceObjectId;
  classification: SpaceObjectClassification;
  identity: SpaceObjectIdentity;
  spatialState: SpatialState;
  lifecycleState?: SpaceObjectLifecycleState;
  status?: SpaceObjectStatus;
  referenceFrame?: ReferenceFrameId;
  orbitalElements?: OrbitalElements;
  stateVector?: StateVector;
  propagatorId?: PropagatorId;
  health?: Partial<SpaceObjectHealth>;
  ownership?: Partial<OwnershipMetadata>;
  visualMetadata?: Partial<VisualMetadata>;
  telemetrySubscriptions?: TelemetrySubscription[];
  metadata?: Record<string, unknown>;
}

/**
 * Create an immutable SpaceObject from a builder.
 */
export function createSpaceObject(builder: SpaceObjectBuilder): SpaceObject {
  const now = Date.now();
  return {
    id: builder.id,
    classification: builder.classification,
    identity: builder.identity,
    spatialState: builder.spatialState,
    lifecycleState: builder.lifecycleState ?? 'created',
    status: builder.status ?? 'nominal',
    referenceFrame: builder.referenceFrame ?? 'argus.frame.eci' as ReferenceFrameId,
    orbitalElements: builder.orbitalElements,
    stateVector: builder.stateVector,
    propagatorId: builder.propagatorId,
    health: {
      power: builder.health?.power ?? 'nominal',
      communications: builder.health?.communications ?? 'nominal',
      navigation: builder.health?.navigation ?? 'nominal',
      payload: builder.health?.payload ?? 'nominal',
      thermal: builder.health?.thermal ?? 'nominal',
      overall: builder.health?.overall ?? 'operational',
    },
    ownership: {
      owner: builder.ownership?.owner ?? builder.identity.owner,
      launchDate: builder.ownership?.launchDate,
      decommissionDate: builder.ownership?.decommissionDate,
      tags: builder.ownership?.tags ?? builder.identity.tags,
    },
    visualMetadata: builder.visualMetadata ?? {},
    telemetrySubscriptions: builder.telemetrySubscriptions ?? [],
    createdAt: now,
    updatedAt: now,
    metadata: builder.metadata ?? {},
  };
}

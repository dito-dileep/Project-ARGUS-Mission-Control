/**
 * Universal Object Framework — generic types for every trackable entity
 * in ARGUS. Renderer-independent; no satellite-specific logic.
 */

/** Branded object identifier. */
export type ArgusObjectId = string & { readonly __brand: 'ArgusObjectId' };

export function asObjectId(value: string): ArgusObjectId {
  return value as ArgusObjectId;
}

/** Supported object classifications (extensible). */
export type ObjectType =
  | 'satellite'
  | 'aircraft'
  | 'ship'
  | 'weather'
  | 'ground-station'
  | 'drone'
  | 'iot'
  | 'vehicle'
  | 'sensor'
  | 'generic';

export type ObjectLifecycleState =
  | 'creating'
  | 'active'
  | 'inactive'
  | 'archived'
  | 'destroyed';

export type ObjectStatusLevel =
  | 'nominal'
  | 'standby'
  | 'degraded'
  | 'warning'
  | 'critical'
  | 'offline'
  | 'unknown';

/** Geodetic position (WGS84). */
export interface ObjectPosition {
  readonly latitude: number;
  readonly longitude: number;
  readonly altitudeMeters: number;
}

/** Velocity vector in m/s (ENU or ECEF — stored as generic components). */
export interface ObjectVelocity {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Orientation as unit quaternion [x, y, z, w]. */
export type ObjectOrientation = readonly [number, number, number, number];

/** Arbitrary key-value metadata. */
export type ObjectMetadata = Readonly<Record<string, string | number | boolean>>;

/** Command descriptor (future execution). */
export interface ObjectCommandDescriptor {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
}

/** Event record for object timeline (placeholder). */
export interface ObjectEventRecord {
  readonly id: string;
  readonly kind: string;
  readonly timestamp: number;
  readonly message: string;
}

/**
 * Core object model — every trackable entity in ARGUS conforms to this.
 */
export interface ArgusObject {
  readonly id: ArgusObjectId;
  readonly name: string;
  readonly type: ObjectType;
  readonly position: ObjectPosition;
  readonly velocity: ObjectVelocity;
  readonly orientation: ObjectOrientation;
  readonly selected: boolean;
  readonly visible: boolean;
  readonly metadata: ObjectMetadata;
  readonly status: ObjectStatusLevel;
  readonly lifecycle: ObjectLifecycleState;
  readonly commands: ReadonlyArray<ObjectCommandDescriptor>;
  readonly events: ReadonlyArray<ObjectEventRecord>;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** Input for object creation via factory. */
export interface ArgusObjectInput {
  readonly id?: string;
  readonly name: string;
  readonly type: ObjectType;
  readonly position?: Partial<ObjectPosition>;
  readonly velocity?: Partial<ObjectVelocity>;
  readonly orientation?: ObjectOrientation;
  readonly visible?: boolean;
  readonly metadata?: ObjectMetadata;
  readonly status?: ObjectStatusLevel;
  readonly lifecycle?: ObjectLifecycleState;
  readonly commands?: ReadonlyArray<ObjectCommandDescriptor>;
}

/** Partial update payload. */
export type ArgusObjectPatch = Partial<
  Pick<
    ArgusObject,
    | 'name'
    | 'type'
    | 'position'
    | 'velocity'
    | 'orientation'
    | 'selected'
    | 'visible'
    | 'metadata'
    | 'status'
    | 'lifecycle'
    | 'commands'
    | 'events'
  >
>;

/** Object framework event map (published on EventBus). */
export interface ObjectEventMap extends Record<string, unknown[]> {
  'object:created': [{ object: ArgusObject; timestamp: number }];
  'object:updated': [{ object: ArgusObject; previous: ArgusObject; timestamp: number }];
  'object:removed': [{ objectId: ArgusObjectId; timestamp: number }];
  'object:selected': [{ objectId: ArgusObjectId | null; timestamp: number }];
  'object:visibility-changed': [{ objectId: ArgusObjectId; visible: boolean; timestamp: number }];
  'object:lifecycle-changed': [{ object: ArgusObject; previous: ObjectLifecycleState; timestamp: number }];
}

export const OBJECT_PLUGIN_ID = 'argus.objects' as const;
export const OBJECT_SERVICE_ID = 'argus.objects.service' as const;
export const OBJECT_SELECTION_SERVICE_ID = 'argus.objects.selection' as const;

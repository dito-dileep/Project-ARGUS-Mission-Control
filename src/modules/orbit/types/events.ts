/**
 * Orbital subsystem event types (Phase 8 event integration).
 *
 * All events route through the Core EventBus for unified, type-safe
 * event delivery across module boundaries.
 */

import type { SpaceObjectId, ReferenceFrameId } from './ids';
import type { SpaceObject, OrbitalElements } from './space-object';

/**
 * Simulation lifecycle events.
 */
export interface SimulationStartedEvent {
  readonly kind: 'orbit:simulation:started';
  readonly timestamp: number; // when simulation started
  readonly accelerationFactor: number; // relative to real-time
}

export interface SimulationPausedEvent {
  readonly kind: 'orbit:simulation:paused';
  readonly timestamp: number;
}

export interface SimulationResumedEvent {
  readonly kind: 'orbit:simulation:resumed';
  readonly timestamp: number;
  readonly accelerationFactor: number;
}

export interface SimulationTimeChangedEvent {
  readonly kind: 'orbit:simulation:time-changed';
  readonly oldTime: number; // previous simulation time
  readonly newTime: number; // new simulation time
  readonly isJump: boolean; // true if time was set directly (not stepped)
}

/**
 * Object lifecycle events.
 */
export interface ObjectCreatedEvent {
  readonly kind: 'orbit:object:created';
  readonly object: SpaceObject;
  readonly timestamp: number;
}

export interface ObjectUpdatedEvent {
  readonly kind: 'orbit:object:updated';
  readonly objectId: SpaceObjectId;
  readonly changes: Partial<SpaceObject>; // what changed
  readonly oldState: SpaceObject; // for undo/rollback
  readonly timestamp: number;
}

export interface ObjectRemovedEvent {
  readonly kind: 'orbit:object:removed';
  readonly objectId: SpaceObjectId;
  readonly reason: 'user' | 'decommissioned' | 'deorbited' | 'system';
  readonly timestamp: number;
}

export interface ObjectActivatedEvent {
  readonly kind: 'orbit:object:activated';
  readonly objectId: SpaceObjectId;
  readonly timestamp: number;
}

export interface ObjectDeactivatedEvent {
  readonly kind: 'orbit:object:deactivated';
  readonly objectId: SpaceObjectId;
  readonly timestamp: number;
}

export interface ObjectDestroyedEvent {
  readonly kind: 'orbit:object:destroyed';
  readonly objectId: SpaceObjectId;
  readonly timestamp: number;
}

/**
 * State update events (continuous propagation).
 */
export interface OrbitUpdatedEvent {
  readonly kind: 'orbit:state:updated';
  readonly objectId: SpaceObjectId;
  readonly newElements: OrbitalElements;
  readonly propagationTimestep: number; // step size used
  readonly timestamp: number;
}

export interface PropagationStartedEvent {
  readonly kind: 'orbit:propagation:started';
  readonly objectId: SpaceObjectId;
  readonly propagatorId: string;
  readonly timestamp: number;
}

export interface PropagationStoppedEvent {
  readonly kind: 'orbit:propagation:stopped';
  readonly objectId: SpaceObjectId;
  readonly propagatorId: string;
  readonly timestamp: number;
}

export interface PropagationUpdatedEvent {
  readonly kind: 'orbit:propagation:updated';
  readonly objectId: SpaceObjectId;
  readonly propagatorId: string;
  readonly timestamp: number;
  readonly state: unknown;
}

export interface PredictionCompletedEvent {
  readonly kind: 'orbit:prediction:completed';
  readonly objectId: SpaceObjectId;
  readonly timestamp: number;
  readonly state: unknown;
}

export interface PredictionFailedEvent {
  readonly kind: 'orbit:prediction:failed';
  readonly objectId: SpaceObjectId;
  readonly timestamp: number;
  readonly reason: string;
}

/**
 * Reference frame and coordinate transformation events.
 */
export interface ReferenceFrameChangedEvent {
  readonly kind: 'orbit:frame:changed';
  readonly objectId: SpaceObjectId;
  readonly oldFrame: ReferenceFrameId;
  readonly newFrame: ReferenceFrameId;
  readonly timestamp: number;
}

/**
 * Visibility and contact events (Phase 6-7 future).
 */
export interface VisibilityChangedEvent {
  readonly kind: 'orbit:visibility:changed';
  readonly objectId: SpaceObjectId;
  readonly isVisible: boolean; // from observer perspective
  readonly reason: 'line-of-sight' | 'eclipse' | 'horizon';
  readonly timestamp: number;
}

/**
 * Ground track and prediction events (Phase 7 future).
 */
export interface GroundTrackUpdatedEvent {
  readonly kind: 'orbit:ground-track:updated';
  readonly objectId: SpaceObjectId;
  readonly trackPoints: Array<{ lat: number; lon: number; timestamp: number }>;
  readonly timestamp: number;
}

/**
 * Union of all orbital events for EventBus.
 */
export type OrbitEventUnion =
  | SimulationStartedEvent
  | SimulationPausedEvent
  | SimulationResumedEvent
  | SimulationTimeChangedEvent
  | ObjectCreatedEvent
  | ObjectUpdatedEvent
  | ObjectRemovedEvent
  | ObjectActivatedEvent
  | ObjectDeactivatedEvent
  | ObjectDestroyedEvent
  | OrbitUpdatedEvent
  | PropagationStartedEvent
  | PropagationStoppedEvent
  | PropagationUpdatedEvent
  | PredictionCompletedEvent
  | PredictionFailedEvent
  | ReferenceFrameChangedEvent
  | VisibilityChangedEvent
  | GroundTrackUpdatedEvent;

/**
 * OrbitEventMap — extends Core's EventBus with orbital events.
 *
 * Use this to augment CoreEventMap in core.ts:
 * ```ts
 * export interface CoreEventMap extends ..., OrbitEventMap { }
 * ```
 */
export interface OrbitEventMap extends Record<string, unknown[]> {
  'orbit:simulation:started': [SimulationStartedEvent];
  'orbit:simulation:paused': [SimulationPausedEvent];
  'orbit:simulation:resumed': [SimulationResumedEvent];
  'orbit:simulation:time-changed': [SimulationTimeChangedEvent];
  'orbit:object:created': [ObjectCreatedEvent];
  'orbit:object:updated': [ObjectUpdatedEvent];
  'orbit:object:removed': [ObjectRemovedEvent];
  'orbit:object:activated': [ObjectActivatedEvent];
  'orbit:object:deactivated': [ObjectDeactivatedEvent];
  'orbit:object:destroyed': [ObjectDestroyedEvent];
  'orbit:state:updated': [OrbitUpdatedEvent];
  'orbit:propagation:started': [PropagationStartedEvent];
  'orbit:propagation:stopped': [PropagationStoppedEvent];
  'orbit:propagation:updated': [PropagationUpdatedEvent];
  'orbit:prediction:completed': [PredictionCompletedEvent];
  'orbit:prediction:failed': [PredictionFailedEvent];
  'orbit:frame:changed': [ReferenceFrameChangedEvent];
  'orbit:visibility:changed': [VisibilityChangedEvent];
  'orbit:ground-track:updated': [GroundTrackUpdatedEvent];
}

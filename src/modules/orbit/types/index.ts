/**
 * Orbital subsystem public type surface.
 *
 * All consumers import from this barrel to ensure they get the
 * canonical definitions.
 */

// IDs
export { REFERENCE_FRAMES, PROPAGATORS } from './ids';
export type {
  SpaceObjectId,
  ReferenceFrameId,
  PropagatorId,
  GroundStationId,
} from './ids';
export {
  asSpaceObjectId,
  asReferenceFrameId,
  asPropagatorId,
  asGroundStationId,
} from './ids';

// Space Objects
export {
  SPACE_OBJECT_CLASSIFICATIONS,
  HEALTH_STATES,
  createSpaceObject,
} from './space-object';
export type {
  SpaceObject,
  SpaceObjectBuilder,
  SpaceObjectClassification,
  OrbitalElements,
  StateVector,
  HealthState,
  OwnershipMetadata,
  VisualMetadata,
  TelemetrySubscription,
} from './space-object';

// Events
export type {
  SimulationStartedEvent,
  SimulationPausedEvent,
  SimulationResumedEvent,
  SimulationTimeChangedEvent,
  ObjectCreatedEvent,
  ObjectUpdatedEvent,
  ObjectRemovedEvent,
  ObjectActivatedEvent,
  ObjectDeactivatedEvent,
  ObjectDestroyedEvent,
  OrbitUpdatedEvent,
  ReferenceFrameChangedEvent,
  VisibilityChangedEvent,
  GroundTrackUpdatedEvent,
  OrbitEventUnion,
  OrbitEventMap,
} from './events';

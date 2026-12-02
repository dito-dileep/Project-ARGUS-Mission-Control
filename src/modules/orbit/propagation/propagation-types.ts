import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import type { CoordinateTransformer } from '../coordinates/coordinate-transformer';
import type { ReferenceFrameId, PropagatorId } from '../types/ids';
import type { Cartesian3D, SpaceObject } from '../types/space-object';
import type { SimulationContext } from '../time/simulation-types';

export interface PropagatorMetadata {
  readonly category: 'kinematic' | 'orbital' | 'atmospheric' | 'ground' | 'custom';
  readonly description: string;
  readonly capabilities: ReadonlyArray<string>;
  readonly defaultEnabled: boolean;
}

export interface PropagationHealth {
  readonly status: 'healthy' | 'warning' | 'error';
  readonly message: string;
  readonly details?: Record<string, unknown>;
}

export interface MotionState {
  readonly position: Cartesian3D;
  readonly velocity: Cartesian3D;
  readonly acceleration: Cartesian3D;
  readonly orientation: {
    readonly roll: number;
    readonly pitch: number;
    readonly yaw: number;
  };
  readonly angularVelocity: Cartesian3D;
  readonly referenceFrame: ReferenceFrameId;
  readonly timestamp: number;
  readonly covariance?: ReadonlyArray<number>;
  readonly quality?: {
    readonly score: number;
    readonly source: string;
  };
}

export interface PropagationConfiguration {
  readonly defaultDeltaTimeMs: number;
  readonly defaultReferenceFrame: ReferenceFrameId;
  readonly allowHotSwap: boolean;
  readonly maxPredictionHorizonMs: number;
  readonly defaultPropagatorId?: PropagatorId;
  readonly physicsConstants: Readonly<Record<string, number>>;
  readonly atmosphereModel?: string;
  readonly gravityModel?: string;
}

export interface PropagationContext {
  readonly simulationTime: number;
  readonly deltaTimeMs: number;
  readonly referenceFrame: ReferenceFrameId;
  readonly coordinateTransformer: typeof CoordinateTransformer;
  readonly logger?: Logger;
  readonly diagnostics?: {
    readonly record?: (name: string, value: number) => void;
  };
  readonly configuration: PropagationConfiguration;
  readonly physicsConstants: Readonly<Record<string, number>>;
  readonly atmosphereModel?: string;
  readonly gravityModel?: string;
  readonly bus?: EventBus;
  readonly object?: SpaceObject;
  readonly simulationContext?: SimulationContext;
}

export interface Propagator {
  readonly id: PropagatorId;
  readonly name: string;
  readonly version: string;
  readonly metadata: PropagatorMetadata;
  initialize(context: PropagationContext): void | Promise<void>;
  propagate(state: MotionState, context: PropagationContext): MotionState;
  predict(state: MotionState, context: PropagationContext): MotionState;
  reset(): void;
  dispose(): void;
  supports(object: SpaceObject): boolean;
  health(): PropagationHealth;
}

export interface PropagationAssignment {
  readonly objectId: string;
  readonly propagatorId: PropagatorId;
  readonly enabled: boolean;
}

export interface PropagationResult {
  readonly objectId: string;
  readonly propagatorId: PropagatorId;
  readonly timestamp: number;
  readonly state: MotionState;
}

export interface PropagationDiagnosticsSnapshot {
  readonly registeredPropagators: number;
  readonly activeAssignments: number;
  readonly enabledAssignments: number;
  readonly lastPropagationAt?: number;
  readonly lastPredictionAt?: number;
}

export const DEFAULT_PROPAGATION_CONFIGURATION: PropagationConfiguration = {
  defaultDeltaTimeMs: 1000,
  defaultReferenceFrame: 'argus.frame.eci' as ReferenceFrameId,
  allowHotSwap: true,
  maxPredictionHorizonMs: 86400000,
  physicsConstants: {
    muEarth: 398600.4418,
    earthRadiusM: 6378137,
  },
  atmosphereModel: 'none',
  gravityModel: 'central-point-mass',
};

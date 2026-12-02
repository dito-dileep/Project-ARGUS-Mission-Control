import { asEventName } from '../../../core/ids';
import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import type { SpaceObject } from '../types/space-object';
import type { PropagatorId } from '../types/ids';
import type {
  MotionState,
  PropagationAssignment,
  PropagationContext,
  PropagationDiagnosticsSnapshot,
  PropagationHealth,
  Propagator,
} from './propagation-types';

export class PropagationManager {
  private readonly propagators = new Map<PropagatorId, Propagator>();
  private readonly assignments = new Map<string, PropagationAssignment>();
  private readonly bus?: EventBus;
  private readonly logger?: Logger;
  private lastPropagationAt?: number;
  private lastPredictionAt?: number;

  public constructor(options: {
    readonly bus?: EventBus;
    readonly logger?: Logger;
    readonly configuration?: { readonly defaultDeltaTimeMs: number; readonly defaultReferenceFrame: never; readonly allowHotSwap: boolean; readonly maxPredictionHorizonMs: number; readonly defaultPropagatorId?: never; readonly physicsConstants: Readonly<Record<string, number>>; readonly atmosphereModel?: string; readonly gravityModel?: string; };
  }) {
    this.bus = options.bus;
    this.logger = options.logger;
  }

  public register(propagator: Propagator): void {
    this.propagators.set(propagator.id, propagator);
    this.logger?.debug(`Registered propagator "${propagator.name}".`);
  }

  public unregister(id: PropagatorId): Propagator | undefined {
    const propagator = this.propagators.get(id);
    if (!propagator) return undefined;
    propagator.dispose();
    this.propagators.delete(id);
    return propagator;
  }

  public list(): ReadonlyArray<Propagator> {
    return Array.from(this.propagators.values());
  }

  public get(id: PropagatorId): Propagator | undefined {
    return this.propagators.get(id);
  }

  public assign(object: SpaceObject, propagatorId: PropagatorId, enabled = true): void {
    this.assignments.set(object.id, {
      objectId: object.id,
      propagatorId,
      enabled,
    });
  }

  public enable(objectId: string): void {
    const assignment = this.assignments.get(objectId);
    if (!assignment) return;
    this.assignments.set(objectId, { ...assignment, enabled: true });
  }

  public disable(objectId: string): void {
    const assignment = this.assignments.get(objectId);
    if (!assignment) return;
    this.assignments.set(objectId, { ...assignment, enabled: false });
  }

  public removeAssignment(objectId: string): void {
    this.assignments.delete(objectId);
  }

  public async updateActive(context: PropagationContext): Promise<ReadonlyArray<PropagationResult>> {
    const results: PropagationResult[] = [];
    for (const [objectId, assignment] of this.assignments.entries()) {
      if (!assignment.enabled) continue;
      const propagator = this.propagators.get(assignment.propagatorId);
      if (!propagator) continue;
      const state = this.buildMotionState(objectId, context);
      const nextState = propagator.propagate(state, context);
      this.lastPropagationAt = Date.now();
      results.push({
        objectId,
        propagatorId: assignment.propagatorId,
        timestamp: nextState.timestamp,
        state: nextState,
      });
      this.bus?.publish(asEventName('orbit:propagation:updated'), {
        kind: 'orbit:propagation:updated',
        objectId,
        propagatorId: assignment.propagatorId,
        timestamp: Date.now(),
        state: nextState,
      } as never);
    }
    return results;
  }

  public async predict(objectId: string, context: PropagationContext): Promise<MotionState | undefined> {
    const assignment = this.assignments.get(objectId);
    if (!assignment) return undefined;
    const propagator = this.propagators.get(assignment.propagatorId);
    if (!propagator) return undefined;
    const state = this.buildMotionState(objectId, context);
    const predicted = propagator.predict(state, context);
    this.lastPredictionAt = Date.now();
    this.bus?.publish(asEventName('orbit:prediction:completed'), {
      kind: 'orbit:prediction:completed',
      objectId,
      timestamp: Date.now(),
      state: predicted,
    } as never);
    return predicted;
  }

  public getDiagnostics(): PropagationDiagnosticsSnapshot {
    return {
      registeredPropagators: this.propagators.size,
      activeAssignments: this.assignments.size,
      enabledAssignments: Array.from(this.assignments.values()).filter((entry) => entry.enabled).length,
      lastPropagationAt: this.lastPropagationAt,
      lastPredictionAt: this.lastPredictionAt,
    };
  }

  public health(): PropagationHealth {
    if (this.propagators.size === 0) {
      return {
        status: 'warning',
        message: 'No propagators registered.',
      };
    }
    return {
      status: 'healthy',
      message: `Registered ${this.propagators.size} propagators.`,
    };
  }

  private buildMotionState(objectId: string, context: PropagationContext): MotionState {
    return {
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      acceleration: { x: 0, y: 0, z: 0 },
      orientation: { roll: 0, pitch: 0, yaw: 0 },
      angularVelocity: { x: 0, y: 0, z: 0 },
      referenceFrame: context.referenceFrame,
      timestamp: context.simulationTime,
      quality: {
        score: 1,
        source: objectId,
      },
    };
  }
}

export interface PropagationResult {
  readonly objectId: string;
  readonly propagatorId: PropagatorId;
  readonly timestamp: number;
  readonly state: MotionState;
}

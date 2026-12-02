import type { SpaceObject } from '../types/space-object';
import type { PropagatorId } from '../types/ids';
import type { MotionState, PropagationContext, PropagationHealth, Propagator, PropagatorMetadata } from './propagation-types';

export abstract class BasePropagator implements Propagator {
  public abstract readonly id: PropagatorId;
  public abstract readonly name: string;
  public abstract readonly version: string;
  public abstract readonly metadata: PropagatorMetadata;

  public initialize(_context: PropagationContext): void {
    // no-op by default
  }

  public propagate(state: MotionState, context: PropagationContext): MotionState {
    return this.predict(state, context);
  }

  public abstract predict(state: MotionState, context: PropagationContext): MotionState;

  public reset(): void {
    // no-op by default
  }

  public dispose(): void {
    // no-op by default
  }

  public supports(_object: SpaceObject): boolean {
    return true;
  }

  public health(): PropagationHealth {
    return {
      status: 'healthy',
      message: `${this.name} is available.`,
    };
  }
}

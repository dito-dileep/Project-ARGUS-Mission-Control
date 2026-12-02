import type { SpaceObject } from '../types/space-object';
import { asPropagatorId } from '../types/ids';
import { BasePropagator } from './base-propagator';
import type { MotionState, PropagationContext, PropagatorMetadata } from './propagation-types';

export class LinearMotionPropagator extends BasePropagator {
  public readonly id = asPropagatorId('argus.prop.linear-motion');
  public readonly name = 'Linear Motion';
  public readonly version = '0.1.0';
  public readonly metadata: PropagatorMetadata = {
    category: 'kinematic',
    description: 'Advances the state by velocity over the provided delta time.',
    capabilities: ['linear-motion'],
    defaultEnabled: true,
  };

  public supports(object: SpaceObject): boolean {
    return object.lifecycleState !== 'destroyed';
  }

  public predict(state: MotionState, context: PropagationContext): MotionState {
    const step = context.deltaTimeMs / 1000;
    return {
      ...state,
      position: {
        x: state.position.x + state.velocity.x * step,
        y: state.position.y + state.velocity.y * step,
        z: state.position.z + state.velocity.z * step,
      },
      timestamp: context.simulationTime + context.deltaTimeMs,
    };
  }
}

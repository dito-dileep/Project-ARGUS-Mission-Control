import type { SpaceObject } from '../types/space-object';
import { asPropagatorId } from '../types/ids';
import { BasePropagator } from './base-propagator';
import type { MotionState, PropagationContext, PropagatorMetadata } from './propagation-types';

export class FixedPositionPropagator extends BasePropagator {
  public readonly id = asPropagatorId('argus.prop.fixed-position');
  public readonly name = 'Fixed Position';
  public readonly version = '0.1.0';
  public readonly metadata: PropagatorMetadata = {
    category: 'kinematic',
    description: 'Keeps the motion state fixed over time.',
    capabilities: ['fixed-position'],
    defaultEnabled: true,
  };

  public supports(object: SpaceObject): boolean {
    return object.lifecycleState !== 'destroyed';
  }

  public predict(state: MotionState, _context: PropagationContext): MotionState {
    return {
      ...state,
      timestamp: _context.simulationTime + _context.deltaTimeMs,
    };
  }
}

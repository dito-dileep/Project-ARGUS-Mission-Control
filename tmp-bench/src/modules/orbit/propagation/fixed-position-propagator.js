import { asPropagatorId } from '../types/ids';
import { BasePropagator } from './base-propagator';
export class FixedPositionPropagator extends BasePropagator {
    id = asPropagatorId('argus.prop.fixed-position');
    name = 'Fixed Position';
    version = '0.1.0';
    metadata = {
        category: 'kinematic',
        description: 'Keeps the motion state fixed over time.',
        capabilities: ['fixed-position'],
        defaultEnabled: true,
    };
    supports(object) {
        return object.lifecycleState !== 'destroyed';
    }
    predict(state, _context) {
        return {
            ...state,
            timestamp: _context.simulationTime + _context.deltaTimeMs,
        };
    }
}

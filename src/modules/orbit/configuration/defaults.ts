import { asPluginId } from '../../../core/ids';
import type { SpaceObjectLifecycleState, SpaceObjectStatus } from '../types/space-object';

export const ORBIT_PLUGIN_ID = asPluginId('argus.orbit');
export const ORBIT_SERVICE_ID = 'argus.orbit.registry';
export const ORBIT_DIAGNOSTICS_SERVICE_ID = 'argus.orbit.diagnostics';
export const ORBIT_TIME_SERVICE_ID = 'argus.orbit.time';
export const ORBIT_SIMULATION_LOOP_SERVICE_ID = 'argus.orbit.simulation-loop';

export interface OrbitConfiguration {
  readonly namespace: string;
  readonly defaultLifecycleState: SpaceObjectLifecycleState;
  readonly defaultStatus: SpaceObjectStatus;
  readonly eventPrefix: string;
}

export const DEFAULT_ORBIT_CONFIGURATION: OrbitConfiguration = {
  namespace: 'argus.orbit',
  defaultLifecycleState: 'ready',
  defaultStatus: 'nominal',
  eventPrefix: 'orbit',
};

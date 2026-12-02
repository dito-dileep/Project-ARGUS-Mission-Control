import type { Plugin } from '../../../core/plugin';
import { ObjectRegistry } from '../objects/object-registry';
import { registerOrbitCommands } from '../commands/orbit-commands';
import { registerChronosCommands } from '../commands/chronos-commands';
import {
  DEFAULT_ORBIT_CONFIGURATION,
  ORBIT_DIAGNOSTICS_SERVICE_ID,
  ORBIT_PLUGIN_ID,
  ORBIT_SERVICE_ID,
  ORBIT_SIMULATION_LOOP_SERVICE_ID,
  ORBIT_TIME_SERVICE_ID,
} from '../configuration/defaults';
import { PropagationService } from '../propagation/propagation-service';
import { PropagationManager } from '../propagation/propagation-manager';
import { FixedPositionPropagator } from '../propagation/fixed-position-propagator';
import { LinearMotionPropagator } from '../propagation/linear-motion-propagator';
import { registerPropagationCommands } from '../propagation/propagation-commands';
import { SimulationClock } from '../time/simulation-clock';
import { CoordinateTransformer } from '../coordinates/coordinate-transformer';
import { VisibilityService } from '../visibility/visibility-service';
import { SimulationLoop } from '../time/simulation-loop';
import { TimeService } from '../time/time-service';
import { PropagationSimulationSystem } from '../propagation/propagation-simulation-system';

interface OrbitDiagnosticsSnapshot {
  readonly objectCount: number;
  readonly activeObjects: number;
  readonly archivedObjects: number;
  readonly configuration: typeof DEFAULT_ORBIT_CONFIGURATION;
}

let orbitRegistry: ObjectRegistry | undefined;
let propagationService: PropagationService | undefined;
let propagationManager: PropagationManager | undefined;
let simulationClock: SimulationClock | undefined;
let simulationLoop: SimulationLoop | undefined;
let timeService: TimeService | undefined;
let visibilityService: VisibilityService | undefined;
let cleanupCommands: (() => void) | undefined;
let cleanupClockSubscription: (() => void) | undefined;

export const orbitPlugin: Plugin = {
  id: ORBIT_PLUGIN_ID,
  name: 'Orbit Object Engine',
  version: '0.1.0',
  dependencies: [],

  initialize(ctx): void {
    ctx.logger.info('Orbit object system initialising.', { configuration: DEFAULT_ORBIT_CONFIGURATION });
  },

  start(ctx): void {
    orbitRegistry = new ObjectRegistry(ctx.bus, ctx.logger);
    propagationService = new PropagationService(ctx.bus, ctx.logger);
    propagationManager = new PropagationManager({
      bus: ctx.bus,
      logger: ctx.logger,
    });
    propagationManager.register(new FixedPositionPropagator());
    propagationManager.register(new LinearMotionPropagator());
    simulationClock = new SimulationClock(ctx.bus, Date.now());
    simulationLoop = new SimulationLoop({
      clock: simulationClock,
      bus: ctx.bus,
      logger: ctx.logger,
    });
    if (propagationManager) {
      simulationLoop.addSystem(new PropagationSimulationSystem(propagationManager, ctx.bus, ctx.logger));
    }
    cleanupClockSubscription = simulationClock.subscribe(({ isPaused }) => {
      if (isPaused) simulationLoop?.stop();
      else simulationLoop?.start();
    });
    timeService = new TimeService(simulationClock, ctx.bus, ctx.logger);
    visibilityService = new VisibilityService();
    ctx.services.register(ORBIT_SERVICE_ID, orbitRegistry);
    ctx.services.register('argus.orbit.propagation', propagationService);
    ctx.services.register('argus.orbit.propagation-manager', propagationManager);
    ctx.services.register(ORBIT_TIME_SERVICE_ID, simulationClock);
    ctx.services.register(ORBIT_SIMULATION_LOOP_SERVICE_ID, simulationLoop);
    ctx.services.register('argus.orbit.time-service', timeService);
    ctx.services.register('argus.orbit.coordinates', CoordinateTransformer);
    ctx.services.register('argus.orbit.visibility', visibilityService);
    ctx.services.register(ORBIT_DIAGNOSTICS_SERVICE_ID, {
      getSnapshot: (): OrbitDiagnosticsSnapshot => ({
        objectCount: orbitRegistry?.count() ?? 0,
        activeObjects: orbitRegistry?.list().filter((object) => object.lifecycleState === 'active').length ?? 0,
        archivedObjects: orbitRegistry?.list().filter((object) => object.lifecycleState === 'archived').length ?? 0,
        configuration: DEFAULT_ORBIT_CONFIGURATION,
      }),
    });
    cleanupCommands = (() => {
      const orbitCleanup = registerOrbitCommands({
        commands: ctx.commands,
        services: ctx.services,
      });
      const chronosCleanup = registerChronosCommands({
        commands: ctx.commands,
        services: ctx.services,
      });
      const propagationCleanup = registerPropagationCommands({
        commands: ctx.commands,
        services: ctx.services,
      });
      return () => {
        orbitCleanup();
        chronosCleanup();
        propagationCleanup();
      };
    })();
    simulationClock.start();
    ctx.logger.info('Orbit object system started.');
  },

  stop(ctx): void {
    cleanupCommands?.();
    cleanupCommands = undefined;
    cleanupClockSubscription?.();
    cleanupClockSubscription = undefined;
    simulationLoop?.stop();
    propagationService = undefined;
    propagationManager = undefined;
    simulationClock = undefined;
    simulationLoop = undefined;
    timeService = undefined;
    visibilityService = undefined;
    orbitRegistry = undefined;
    ctx.logger.info('Orbit object system stopped.');
  },

  health(): import('../../../core/health').HealthReport {
    return {
      id: ORBIT_PLUGIN_ID as unknown as string,
      status: orbitRegistry && orbitRegistry.count() >= 0 ? 'healthy' : 'warning',
      message: orbitRegistry ? 'Orbit object registry is available.' : 'Orbit object registry is not initialised.',
      timestamp: Date.now(),
    };
  },
};

export {
  ORBIT_PLUGIN_ID,
  ORBIT_SERVICE_ID,
  ORBIT_DIAGNOSTICS_SERVICE_ID,
  ORBIT_TIME_SERVICE_ID,
  ORBIT_SIMULATION_LOOP_SERVICE_ID,
};

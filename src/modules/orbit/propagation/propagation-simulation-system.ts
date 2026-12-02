import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import type { SimulationContext, SimulationSystem } from '../time/simulation-types';
import type { PropagationContext } from './propagation-types';
import type { PropagationManager } from './propagation-manager';

export class PropagationSimulationSystem implements SimulationSystem {
  public readonly id = 'argus.orbit.propagation-system';
  public readonly name = 'Orbit Propagation';
  public readonly priority = 100;
  public readonly enabled = true;

  private readonly manager: PropagationManager;
  private readonly bus?: EventBus;
  private readonly logger?: Logger;

  public constructor(manager: PropagationManager, bus?: EventBus, logger?: Logger) {
    this.manager = manager;
    this.bus = bus;
    this.logger = logger;
  }

  public async update(deltaTime: number, context: SimulationContext): Promise<void> {
    const propagationContext: PropagationContext = {
      simulationTime: context.clock.currentTime,
      deltaTimeMs: deltaTime,
      referenceFrame: 'argus.frame.eci' as never,
      coordinateTransformer: {} as never,
      logger: this.logger,
      diagnostics: {
        record: (name: string, value: number) => {
          this.logger?.debug(`Propagation metric ${name}: ${value}`);
        },
      },
      configuration: {
        defaultDeltaTimeMs: deltaTime,
        defaultReferenceFrame: 'argus.frame.eci' as never,
        allowHotSwap: true,
        maxPredictionHorizonMs: 86400000,
        physicsConstants: {},
      },
      physicsConstants: {},
      bus: this.bus,
      simulationContext: context,
    };
    await this.manager.updateActive(propagationContext);
  }
}

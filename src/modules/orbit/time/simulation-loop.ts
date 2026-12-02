import { asEventName } from '../../../core/ids';
import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import { SimulationScheduler } from './simulation-scheduler';
import type { SimulationContext, SimulationMetrics, SimulationSystem } from './simulation-types';
import type { SimulationClockLike } from './simulation-types';

export interface SimulationLoopOptions {
  readonly clock: SimulationClockLike;
  readonly bus: EventBus;
  readonly logger: Logger;
  readonly systems?: ReadonlyArray<SimulationSystem>;
}

export class SimulationLoop {
  private readonly clock: SimulationClockLike;
  private readonly bus: EventBus;
  private readonly logger: Logger;
  private readonly scheduler = new SimulationScheduler();
  private readonly systems: SimulationSystem[];
  private frameCount = 0;
  private lastUpdateDurationMs = 0;
  private lastFixedUpdateDurationMs = 0;
  private lastSchedulerLoadMs = 0;

  public constructor(options: SimulationLoopOptions) {
    this.clock = options.clock;
    this.bus = options.bus;
    this.logger = options.logger;
    this.systems = [...(options.systems ?? [])].sort((left, right) => right.priority - left.priority);
  }

  public addSystem(system: SimulationSystem): void {
    this.systems.push(system);
    this.systems.sort((left, right) => right.priority - left.priority);
  }

  public addTask(task: { id: string; name: string; priority: number; run: (deltaTime: number) => void | Promise<void>; delayMs?: number; repeat?: boolean; intervalMs?: number; enabled?: boolean }): void {
    this.scheduler.schedule({
      id: task.id,
      name: task.name,
      priority: task.priority,
      run: task.run,
      delayMs: task.delayMs,
      repeat: task.repeat,
      intervalMs: task.intervalMs,
      enabled: task.enabled,
    });
  }

  public async runFrame(deltaTime: number): Promise<SimulationMetrics> {
    const start = performance.now();
    this.frameCount += 1;
    this.clock.step(deltaTime);

    const context: SimulationContext = {
      clock: this.clock,
      bus: this.bus,
      logger: this.logger,
      metrics: {
        fps: 1000 / Math.max(deltaTime, 1),
        frameTimeMs: deltaTime,
        fixedUpdateDurationMs: 0,
        updateDurationMs: 0,
        schedulerLoadMs: 0,
        frameCount: this.frameCount,
      },
    };

    const updateStart = performance.now();
    for (const system of this.systems.filter((entry) => entry.enabled !== false)) {
      await system.update?.(deltaTime, context);
    }
    this.lastUpdateDurationMs = performance.now() - updateStart;

    const fixedStart = performance.now();
    for (const system of this.systems.filter((entry) => entry.enabled !== false)) {
      await system.fixedUpdate?.(deltaTime, context);
    }
    this.lastFixedUpdateDurationMs = performance.now() - fixedStart;

    const schedulerStart = performance.now();
    this.scheduler.run(deltaTime);
    this.lastSchedulerLoadMs = performance.now() - schedulerStart;

    const elapsed = performance.now() - start;
    const metrics: SimulationMetrics = {
      fps: 1000 / Math.max(elapsed, 1),
      frameTimeMs: elapsed,
      fixedUpdateDurationMs: this.lastFixedUpdateDurationMs,
      updateDurationMs: this.lastUpdateDurationMs,
      schedulerLoadMs: this.lastSchedulerLoadMs,
      frameCount: this.frameCount,
    };

    this.bus.publish(asEventName('simulation:tick'), {
      kind: 'simulation:tick',
      timestamp: Date.now(),
      deltaTime,
      currentTime: this.clock.currentTime,
    });
    return metrics;
  }
}

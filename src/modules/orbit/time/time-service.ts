import { asEventName } from '../../../core/ids';
import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import type { SimulationMetrics } from './simulation-types';
import type { SimulationClockLike } from './simulation-types';

export interface TimeServiceSnapshot {
  readonly simulationTime: number;
  readonly realTime: number;
  readonly missionElapsedTime: number;
  readonly frameCount: number;
  readonly speed: number;
  readonly deltaTime: number;
  readonly elapsedRuntimeMs: number;
}

export class TimeService {
  private startedAt = Date.now();
  private lastRealTime = Date.now();
  private frameCount = 0;
  private lastDeltaTime = 0;
  private readonly bus: EventBus | undefined;
  private readonly logger: Logger | undefined;
  private readonly clock: SimulationClockLike;

  public constructor(clock: SimulationClockLike, bus?: EventBus, logger?: Logger) {
    this.clock = clock;
    this.bus = bus;
    this.logger = logger;
  }

  public getSnapshot(): TimeServiceSnapshot {
    const now = Date.now();
    return {
      simulationTime: this.clock.currentTime,
      realTime: now,
      missionElapsedTime: this.clock.currentTime - this.startedAt,
      frameCount: this.frameCount,
      speed: this.clock.speed,
      deltaTime: this.lastDeltaTime,
      elapsedRuntimeMs: now - this.startedAt,
    };
  }

  public update(metrics: SimulationMetrics): void {
    this.frameCount += 1;
    this.lastDeltaTime = metrics.frameTimeMs;
    const now = Date.now();
    const elapsed = now - this.lastRealTime;
    this.lastRealTime = now;
    this.bus?.publish(asEventName('simulation:tick'), {
      kind: 'simulation:tick',
      timestamp: now,
      deltaTime: elapsed,
      currentTime: this.clock.currentTime,
    });
    this.logger?.debug('Updated simulation time service.', { frameCount: this.frameCount });
  }
}

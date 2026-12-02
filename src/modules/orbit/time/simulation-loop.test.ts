import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../../core/event-bus/event-bus';
import { Logger } from '../../../core/logger/logger';
import type { SimulationSystem } from './simulation-types';
import { SimulationClock } from './simulation-clock';
import { SimulationLoop } from './simulation-loop';

afterEach(() => {
  vi.useRealTimers();
});

describe('SimulationLoop', () => {
  it('starts and stops its interval idempotently', () => {
    vi.useFakeTimers();
    const loop = new SimulationLoop({
      clock: new SimulationClock(undefined, 1_000),
      bus: new EventBus(),
      logger: new Logger('simulation-loop-test'),
    });

    loop.start();
    loop.start();
    expect(vi.getTimerCount()).toBe(1);

    loop.stop();
    loop.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('advances the clock and runs systems by priority before publishing a tick', async () => {
    const clock = new SimulationClock(undefined, 1_000);
    clock.start();
    const bus = new EventBus();
    const order: string[] = [];
    const ticks: unknown[] = [];
    const systems: SimulationSystem[] = [
      {
        id: 'low',
        name: 'Low priority',
        priority: 1,
        enabled: true,
        update: () => {
          order.push('low:update');
        },
        fixedUpdate: () => {
          order.push('low:fixed');
        },
      },
      {
        id: 'high',
        name: 'High priority',
        priority: 10,
        enabled: true,
        update: () => {
          order.push('high:update');
        },
        fixedUpdate: () => {
          order.push('high:fixed');
        },
      },
    ];
    bus.subscribe('simulation:tick', (...args: unknown[]) => {
      ticks.push(args[0]);
    });
    const loop = new SimulationLoop({
      clock,
      bus,
      logger: new Logger('simulation-loop-test'),
      systems,
    });

    const metrics = await loop.runFrame(250);

    expect(clock.getCurrentTime()).toBe(1_250);
    expect(order).toEqual(['high:update', 'low:update', 'high:fixed', 'low:fixed']);
    expect(metrics.frameCount).toBe(1);
    expect(ticks).toHaveLength(1);
    expect(ticks[0]).toMatchObject({
      kind: 'simulation:tick',
      deltaTime: 250,
      currentTime: 1_250,
    });
  });
});

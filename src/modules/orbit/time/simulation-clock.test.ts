import { describe, expect, it } from 'vitest';
import { SimulationClock } from './simulation-clock';

describe('SimulationClock', () => {
  it('advances only while running and applies the configured speed', () => {
    const clock = new SimulationClock(undefined, 1_000);

    clock.step(1_000);
    expect(clock.getCurrentTime()).toBe(1_000);

    clock.start();
    clock.setAcceleration(60);
    clock.step(1_000);
    expect(clock.getCurrentTime()).toBe(61_000);
    expect(clock.deltaTime).toBe(60_000);

    clock.pause();
    clock.step(1_000);
    expect(clock.getCurrentTime()).toBe(61_000);

    clock.resume();
    clock.step(500);
    expect(clock.getCurrentTime()).toBe(91_000);
  });

  it('scrubs time and resets to the original start time', () => {
    const clock = new SimulationClock(undefined, 1_000);

    clock.start();
    clock.step(500);
    clock.setTime(30_000);
    expect(clock.getCurrentTime()).toBe(30_000);
    expect(clock.deltaTime).toBe(28_500);

    clock.reset();
    expect(clock.getCurrentTime()).toBe(1_000);
    expect(clock.deltaTime).toBe(0);
    expect(clock.isPaused).toBe(true);
  });

  it('retains a zero timestamp as the start baseline', () => {
    const clock = new SimulationClock(undefined, 0);

    clock.start();
    clock.step(1_000);
    clock.pause();
    clock.start();

    expect(clock.getSnapshot().startedAt).toBe(0);
    clock.reset();
    expect(clock.getCurrentTime()).toBe(0);
  });

  it('rejects invalid speed and time values', () => {
    const clock = new SimulationClock(undefined, 1_000);

    expect(() => clock.setAcceleration(-1)).toThrow(RangeError);
    expect(() => clock.setAcceleration(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => clock.setTime(Number.NaN)).toThrow(RangeError);
  });
});

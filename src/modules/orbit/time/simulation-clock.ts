import { asEventName } from '../../../core/ids';
import type { EventBus } from '../../../core/event-bus';
import type { SimulationClockLike } from './simulation-types';
import type { SimulationPausedEvent, SimulationResumedEvent, SimulationStartedEvent, SimulationTimeChangedEvent } from '../types/events';

export interface SimulationClockSnapshot {
  readonly currentTime: number;
  readonly isPaused: boolean;
  readonly accelerationFactor: number;
  readonly startedAt?: number;
}

export type SimulationClockListener = (snapshot: SimulationClockSnapshot) => void;

export class SimulationClock implements SimulationClockLike {
  private _currentTime: number;
  private paused = true;
  private accelerationFactor = 1;
  private startedAt: number | undefined;
  private _deltaTime = 0;
  private readonly listeners = new Set<SimulationClockListener>();
  private readonly bus: EventBus | undefined;

  public constructor(bus: EventBus | undefined, initialTime: number = Date.now()) {
    this.bus = bus;
    this._currentTime = initialTime;
  }

  public getSnapshot(): SimulationClockSnapshot {
    return {
      currentTime: this._currentTime,
      isPaused: this.paused,
      accelerationFactor: this.accelerationFactor,
      startedAt: this.startedAt,
    };
  }

  public getCurrentTime(): number {
    return this._currentTime;
  }

  public get isPaused(): boolean {
    return this.paused;
  }

  public get speed(): number {
    return this.accelerationFactor;
  }

  public get deltaTime(): number {
    return this._deltaTime;
  }

  public get fixedStepMs(): number {
    return 1000;
  }

  public get variableStep(): boolean {
    return true;
  }

  public isPausedState(): boolean {
    return this.paused;
  }

  public setAcceleration(factor: number): void {
    if (!Number.isFinite(factor) || factor < 0) {
      throw new RangeError('Simulation speed must be a finite, non-negative number.');
    }
    this.accelerationFactor = Math.max(0, factor);
    this.notify();
  }

  public getAccelerationFactor(): number {
    return this.accelerationFactor;
  }

  public start(): void {
    if (this.startedAt === undefined) {
      this.startedAt = this._currentTime;
    }
    if (!this.paused) return;
    this.paused = false;
    const event: SimulationStartedEvent = {
      kind: 'orbit:simulation:started',
      timestamp: Date.now(),
      accelerationFactor: this.accelerationFactor,
    };
    this.bus?.publish(asEventName('orbit:simulation:started'), event);
    this.notify();
  }

  public pause(): void {
    if (this.paused) return;
    this.paused = true;
    const event: SimulationPausedEvent = {
      kind: 'orbit:simulation:paused',
      timestamp: Date.now(),
    };
    this.bus?.publish(asEventName('orbit:simulation:paused'), event);
    this.notify();
  }

  public resume(): void {
    if (!this.paused) return;
    this.paused = false;
    const event: SimulationResumedEvent = {
      kind: 'orbit:simulation:resumed',
      timestamp: Date.now(),
      accelerationFactor: this.accelerationFactor,
    };
    this.bus?.publish(asEventName('orbit:simulation:resumed'), event);
    this.notify();
  }

  public setTime(time: number): void {
    if (!Number.isFinite(time)) {
      throw new RangeError('Simulation time must be a finite timestamp.');
    }
    const previous = this._currentTime;
    this._currentTime = time;
    this._deltaTime = Math.max(0, time - previous);
    const event: SimulationTimeChangedEvent = {
      kind: 'orbit:simulation:time-changed',
      oldTime: previous,
      newTime: this._currentTime,
      isJump: true,
    };
    this.bus?.publish(asEventName('orbit:simulation:time-changed'), event);
    this.notify();
  }

  public step(milliseconds: number): void {
    if (this.paused) return;
    const previous = this._currentTime;
    const nextTime = previous + milliseconds * this.accelerationFactor;
    this._currentTime = nextTime;
    this._deltaTime = Math.max(0, nextTime - previous);
    const event: SimulationTimeChangedEvent = {
      kind: 'orbit:simulation:time-changed',
      oldTime: previous,
      newTime: nextTime,
      isJump: false,
    };
    this.bus?.publish(asEventName('orbit:simulation:time-changed'), event);
    this.notify();
  }

  public stop(): void {
    this.paused = true;
    this.notify();
  }

  public reset(): void {
    const previous = this._currentTime;
    this._currentTime = this.startedAt ?? this._currentTime;
    this.paused = true;
    this._deltaTime = 0;
    const event: SimulationTimeChangedEvent = {
      kind: 'orbit:simulation:time-changed',
      oldTime: previous,
      newTime: this._currentTime,
      isJump: true,
    };
    this.bus?.publish(asEventName('orbit:simulation:time-changed'), event);
    this.notify();
  }

  public setSpeed(speed: number): void {
    this.setAcceleration(speed);
  }

  public get currentTime(): number {
    return this._currentTime;
  }

  public subscribe(listener: SimulationClockListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}

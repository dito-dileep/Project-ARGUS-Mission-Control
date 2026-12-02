import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';

export interface SimulationMetrics {
  readonly fps: number;
  readonly frameTimeMs: number;
  readonly fixedUpdateDurationMs: number;
  readonly updateDurationMs: number;
  readonly schedulerLoadMs: number;
  readonly frameCount: number;
}

export interface SimulationSystem {
  readonly id: string;
  readonly name: string;
  readonly priority: number;
  readonly enabled: boolean;
  initialize?(context: SimulationContext): void | Promise<void>;
  update?(deltaTime: number, context: SimulationContext): void | Promise<void>;
  fixedUpdate?(deltaTime: number, context: SimulationContext): void | Promise<void>;
  pause?(): void;
  resume?(): void;
  shutdown?(): void | Promise<void>;
  health?(): { readonly status: 'healthy' | 'warning' | 'error'; readonly message: string };
}

export interface SimulationContext {
  readonly clock: SimulationClockLike;
  readonly bus: EventBus;
  readonly logger: Logger;
  readonly metrics: SimulationMetrics;
}

export interface SimulationClockLike {
  readonly currentTime: number;
  readonly deltaTime: number;
  readonly isPaused: boolean;
  readonly speed: number;
  readonly fixedStepMs: number;
  readonly variableStep: boolean;
  start(): void;
  pause(): void;
  resume(): void;
  stop(): void;
  step(amountMs: number): void;
  reset(): void;
  setSpeed(speed: number): void;
}

export interface SimulationEventMap extends Record<string, unknown[]> {
  'simulation:started': [SimulationStartedEvent];
  'simulation:paused': [SimulationPausedEvent];
  'simulation:resumed': [SimulationResumedEvent];
  'simulation:stopped': [SimulationStoppedEvent];
  'simulation:speed-changed': [SimulationSpeedChangedEvent];
  'simulation:tick': [SimulationTickEvent];
  'simulation:step': [SimulationStepEvent];
  'simulation:reset': [SimulationResetEvent];
}

export interface SimulationStartedEvent {
  readonly kind: 'simulation:started';
  readonly timestamp: number;
  readonly initialTime: number;
}

export interface SimulationPausedEvent {
  readonly kind: 'simulation:paused';
  readonly timestamp: number;
}

export interface SimulationResumedEvent {
  readonly kind: 'simulation:resumed';
  readonly timestamp: number;
}

export interface SimulationStoppedEvent {
  readonly kind: 'simulation:stopped';
  readonly timestamp: number;
}

export interface SimulationSpeedChangedEvent {
  readonly kind: 'simulation:speed-changed';
  readonly speed: number;
  readonly timestamp: number;
}

export interface SimulationTickEvent {
  readonly kind: 'simulation:tick';
  readonly timestamp: number;
  readonly deltaTime: number;
  readonly currentTime: number;
}

export interface SimulationStepEvent {
  readonly kind: 'simulation:step';
  readonly timestamp: number;
  readonly amountMs: number;
}

export interface SimulationResetEvent {
  readonly kind: 'simulation:reset';
  readonly timestamp: number;
}

/**
 * Public types for the command subsystem.
 */

import type { CommandId } from '../ids';
import type { Result } from '../types';
import type { EventBus } from '../event-bus';
import type { Logger } from '../logger';
import type { HealthMonitor } from '../health';
import type { Store } from '../state';
import type { ServiceRegistry } from '../plugin';

/**
 * Human-readable metadata used by command palettes, automation
 * endpoints, and the future scripting layer to discover commands.
 */
export interface CommandMetadata {
  readonly title: string;
  readonly description?: string;
  readonly category?: string;
  readonly tags?: ReadonlyArray<string>;
  readonly hidden?: boolean;
}

/**
 * Failure shape returned by `execute` when a command cannot complete.
 * Callers pattern-match on `error.kind` to render the right response.
 */
export interface CommandError {
  readonly kind:
    | 'not-found'
    | 'invalid-args'
    | 'execution-failed'
    | 'cancelled';
  readonly message: string;
  readonly cause?: unknown;
}

/**
 * Read-only accessor over the engine's named stores. Returned
 * inside every `CommandContext`. Future plugin contexts expose the
 * same interface for symmetry.
 */
export interface StoreDirectory {
  get<T>(key: string): Store<T> | undefined;
}

/** Execution context passed to every command. */
export interface CommandContext {
  readonly bus: EventBus;
  readonly logger: Logger;
  readonly health: HealthMonitor;
  readonly stores: StoreDirectory;
  readonly services?: ServiceRegistry;
  /** Token used to cancel the execution, if the command opts-in. */
  readonly signal: AbortSignal;
}

/**
 * Generic command. `TArgs` is the argument tuple shape, `TResult`
 * is the success value returned to the caller.
 *
 * Commands must never throw — wrap failures in a `Result`.
 */
export interface Command<TArgs extends unknown[] = unknown[], TResult = void> {
  readonly id: CommandId;
  readonly metadata: CommandMetadata;
  readonly execute: (args: TArgs, ctx: CommandContext) => Promise<Result<TResult, CommandError>>;
}

/**
 * Map of command-lifecycle events emitted onto the bus.
 */
export interface CommandEventMap extends Record<string, unknown[]> {
  'command:registered': [CommandId];
  'command:unregistered': [CommandId];
  'command:executed': [CommandId, Result<unknown, CommandError>];
}

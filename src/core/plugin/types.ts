/**
 * Public types for the plugin subsystem.
 */

import type { PluginId } from '../ids';
import type { EventBus } from '../event-bus';
import type { Logger } from '../logger';
import type { CommandRegistry, StoreDirectory } from '../command';
import type { HealthMonitor } from '../health';
import type { Store } from '../state';
import type { HealthReport } from '../health';

/**
 * Coarse lifecycle states a plugin transitions through.
 *
 * - `registered`  — known to the manager; not yet initialized.
 * - `initializing` — running `initialize(ctx)`.
 * - `started`      — running, healthy.
 * - `stopping`     — running `stop(ctx)`.
 * - `stopped`      — gracefully halted.
 * - `failed`       — initialization, start, or stop threw.
 * - `disposing`    — running `dispose(ctx)`.
 * - `disposed`     — terminal; cannot be restarted.
 */
export type PluginState =
  | 'registered'
  | 'initializing'
  | 'started'
  | 'stopping'
  | 'stopped'
  | 'failed'
  | 'disposing'
  | 'disposed';

/** Snapshot of a plugin's lifecycle. */
export interface PluginStatus {
  readonly id: PluginId;
  readonly state: PluginState;
  readonly error?: string;
  readonly startedAt?: number;
  readonly stoppedAt?: number;
}

/**
 * Shared service registry. Plugins publish their services by id so
 * React adapters and other plugins can locate them without coupling
 * to the implementation class.
 */
export interface ServiceRegistry {
  /** Register or replace a service. Returns an unregister handle. */
  register<T>(id: string, service: T): () => void;
  /** Get a previously registered service. */
  get<T>(id: string): T | undefined;
  /** True when a service is registered under id. */
  has(id: string): boolean;
}

/**
 * Context handed to every plugin lifecycle hook. The plugin must not
 * retain `ctx` past the hook's return.
 */
export interface PluginContext {
  readonly bus: EventBus;
  readonly logger: Logger;
  readonly commands: CommandRegistry;
  readonly health: HealthMonitor;
  readonly stores: StoreDirectory;
  /** Shared service registry for cross-plugin discovery. */
  readonly services: ServiceRegistry;
  /** Slot for plugin-private state. */
  readonly state: Store<unknown>;
}

/**
 * Plugin contract. Every future module implements this.
 * Lifecycle hooks are optional; the manager only calls hooks
 * that are defined.
 */
export interface Plugin {
  readonly id: PluginId;
  readonly name: string;
  readonly version: string;
  readonly dependencies?: ReadonlyArray<PluginId>;

  initialize?(ctx: PluginContext): void | Promise<void>;
  start?(ctx: PluginContext): void | Promise<void>;
  stop?(ctx: PluginContext): void | Promise<void>;
  dispose?(ctx: PluginContext): void | Promise<void>;

  /** Optional health provider — auto-registered with HealthMonitor. */
  health?(): HealthReport;
}

/**
 * Map of plugin-lifecycle events emitted on the bus.
 */
export interface PluginEventMap extends Record<string, unknown[]> {
  'plugin:registered': [PluginId];
  'plugin:unregistered': [PluginId];
  'plugin:initializing': [PluginId];
  'plugin:initialized': [PluginId];
  'plugin:starting': [PluginId];
  'plugin:started': [PluginId];
  'plugin:stopping': [PluginId];
  'plugin:stopped': [PluginId];
  'plugin:failed': [PluginId, string];
  'plugin:disposing': [PluginId];
  'plugin:disposed': [PluginId];
}
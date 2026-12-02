/**
 * PluginManager — registers, starts, stops, and unregisters plugins.
 *
 * Plugins declare their dependencies by id. The manager resolves the
 * dependency graph topologically before starting any plugin, so a
 * plugin can assume its prerequisites are already started.
 *
 * Lifecycle: `register → start → stop → unregister` (or `dispose`).
 * A plugin that throws during start/stop transitions to `failed`.
 *
 * The manager publishes lifecycle events onto the bus so other
 * subsystems (diagnostics, command palette) can observe state.
 */

import { asEventName } from '../ids';
import type { PluginId } from '../ids';
import type { Result } from '../types';
import { err, ok } from '../types';
import type { EventBus } from '../event-bus';
import type { Logger } from '../logger';
import type { CommandRegistry, StoreDirectory } from '../command';
import type { HealthMonitor } from '../health';
import { createPluginContext } from './plugin-context';
import { ServiceRegistryImpl } from './service-registry';
import type { Plugin, PluginStatus, ServiceRegistry } from './types';

export class PluginManager {
  private readonly plugins = new Map<PluginId, Plugin>();
  private readonly statuses = new Map<PluginId, PluginStatus>();
  private readonly healthUnregisters = new Map<PluginId, () => void>();
  private readonly bus: EventBus;
  private readonly logger: Logger;
  private readonly commands: CommandRegistry;
  private readonly health: HealthMonitor;
  private readonly stores: StoreDirectory;
  private readonly services: ServiceRegistry;

  public constructor(
    bus: EventBus,
    logger: Logger,
    commands: CommandRegistry,
    health: HealthMonitor,
    stores: StoreDirectory,
    services?: ServiceRegistry,
  ) {
    this.bus = bus;
    this.logger = logger;
    this.commands = commands;
    this.health = health;
    this.stores = stores;
    this.services = services ?? new ServiceRegistryImpl();
  }

  /** Shared service registry — same instance held by the CoreEngine. */
  public getServices(): ServiceRegistry {
    return this.services;
  }

  // --------------------------------------------------------------------------
  // Registration
  // --------------------------------------------------------------------------

  public register(plugin: Plugin): () => void {
    if (this.plugins.has(plugin.id)) {
      this.logger.warning(`Plugin "${plugin.id}" already registered.`);
      return () => undefined;
    }

    this.plugins.set(plugin.id, plugin);
    this.statuses.set(plugin.id, { id: plugin.id, state: 'registered' });

    if (plugin.health) {
      const unregister = this.health.register(plugin.id, () => plugin.health!());
      this.healthUnregisters.set(plugin.id, unregister);
    }

    this.bus.publish(asEventName('plugin:registered'), plugin.id);
    this.logger.info(`Registered plugin "${plugin.id}" v${plugin.version}.`);

    return () => this.unregister(plugin.id);
  }

  public unregister(id: PluginId): void {
    const plugin = this.plugins.get(id);
    if (!plugin) return;

    const status = this.statuses.get(id);
    if (status && (status.state === 'started' || status.state === 'stopping')) {
      this.logger.warning(
        `Plugin "${id}" is still running; stopping before unregister.`,
      );
      void this.stop(id).catch(() => undefined);
    }

    if (status?.state !== 'disposed' && plugin.dispose) {
      try {
        const ctx = this.buildContext(plugin);
        plugin.dispose(ctx);
      } catch (cause) {
        this.logger.warning(`Plugin "${id}" dispose threw: ${String(cause)}`);
      }
    }

    const healthUnregister = this.healthUnregisters.get(id);
    if (healthUnregister) {
      healthUnregister();
      this.healthUnregisters.delete(id);
    }

    this.plugins.delete(id);
    this.statuses.set(id, { id, state: 'disposed' });
    this.bus.publish(asEventName('plugin:disposed'), id);
    this.bus.publish(asEventName('plugin:unregistered'), id);
    this.logger.info(`Unregistered plugin "${id}".`);
  }

  // --------------------------------------------------------------------------
  // Lifecycle
  // --------------------------------------------------------------------------

  public async start(id: PluginId): Promise<Result<void, string>> {
    const plugin = this.plugins.get(id);
    if (!plugin) {
      const msg = `Cannot start unregistered plugin "${id}".`;
      this.logger.error(msg);
      return err(msg);
    }
    return this.runLifecycle(id, plugin, 'start');
  }

  public async stop(id: PluginId): Promise<Result<void, string>> {
    const plugin = this.plugins.get(id);
    if (!plugin) {
      const msg = `Cannot stop unregistered plugin "${id}".`;
      this.logger.error(msg);
      return err(msg);
    }
    return this.runLifecycle(id, plugin, 'stop');
  }

  public async startAll(): Promise<Result<void, string>> {
    const order = this.topologicalOrder();
    if (!order.ok) return order;

    for (const id of order.value) {
      const status = this.statuses.get(id);
      if (status?.state === 'started' || status?.state === 'initializing') {
        continue;
      }
      const result = await this.start(id);
      if (!result.ok) return result;
    }
    return ok(undefined);
  }

  public async stopAll(): Promise<Result<void, string>> {
    const ids = Array.from(this.plugins.keys()).reverse();
    for (const id of ids) {
      const status = this.statuses.get(id);
      if (status?.state === 'started') {
        const result = await this.stop(id);
        if (!result.ok) return result;
      }
    }
    return ok(undefined);
  }

  // --------------------------------------------------------------------------
  // Introspection
  // --------------------------------------------------------------------------

  public getStatus(id: PluginId): PluginStatus | undefined {
    return this.statuses.get(id);
  }

  public getAll(): ReadonlyArray<PluginStatus> {
    return Array.from(this.statuses.values());
  }

  public count(): number {
    return this.plugins.size;
  }

  public list(): ReadonlyArray<Plugin> {
    return Array.from(this.plugins.values());
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private buildContext(plugin: Plugin): ReturnType<typeof createPluginContext> {
    return createPluginContext(
      plugin,
      this.bus,
      this.logger,
      this.commands,
      this.health,
      this.stores,
      this.services,
    );
  }

  private async runLifecycle(
    id: PluginId,
    plugin: Plugin,
    phase: 'start' | 'stop',
  ): Promise<Result<void, string>> {
    const ctx = this.buildContext(plugin);

    if (phase === 'start') {
      if (plugin.initialize) {
        this.transition(id, 'initializing');
        try {
          await plugin.initialize(ctx);
          this.bus.publish(asEventName('plugin:initialized'), id);
        } catch (cause) {
          return this.recordFailure(id, cause, 'initialize');
        }
      }

      if (!plugin.start) {
        this.statuses.set(id, {
          id,
          state: 'started',
          startedAt: Date.now(),
        });
        this.bus.publish(asEventName('plugin:started'), id);
        return ok(undefined);
      }

      this.transition(id, 'initializing');
      try {
        await plugin.start(ctx);
      } catch (cause) {
        return this.recordFailure(id, cause, 'start');
      }
      this.statuses.set(id, {
        id,
        state: 'started',
        startedAt: Date.now(),
      });
      this.bus.publish(asEventName('plugin:started'), id);
      this.logger.success(`Plugin "${id}" started.`);
      return ok(undefined);
    }

    if (!plugin.stop) {
      this.statuses.set(id, {
        id,
        state: 'stopped',
        stoppedAt: Date.now(),
      });
      this.bus.publish(asEventName('plugin:stopped'), id);
      return ok(undefined);
    }

    this.transition(id, 'stopping');
    try {
      await plugin.stop(ctx);
    } catch (cause) {
      return this.recordFailure(id, cause, 'stop');
    }
    this.statuses.set(id, {
      id,
      state: 'stopped',
      stoppedAt: Date.now(),
    });
    this.bus.publish(asEventName('plugin:stopped'), id);
    this.logger.info(`Plugin "${id}" stopped.`);
    return ok(undefined);
  }

  private transition(id: PluginId, state: PluginStatus['state']): void {
    this.statuses.set(id, { id, state });
    const eventName =
      state === 'initializing'
        ? 'plugin:initializing'
        : state === 'stopping'
          ? 'plugin:stopping'
          : null;
    if (eventName) {
      this.bus.publish(asEventName(eventName), id);
    }
  }

  private recordFailure(
    id: PluginId,
    cause: unknown,
    phase: string,
  ): Result<never, string> {
    const message = cause instanceof Error ? cause.message : String(cause);
    this.statuses.set(id, {
      id,
      state: 'failed',
      error: message,
    });
    this.bus.publish(asEventName('plugin:failed'), id, message);
    this.logger.error(`Plugin "${id}" ${phase} failed: ${message}`);
    return err(message);
  }

  private topologicalOrder(): Result<PluginId[], string> {
    const visited = new Set<PluginId>();
    const stack = new Set<PluginId>();
    const order: PluginId[] = [];

    const visit = (id: PluginId, chain: PluginId[]): string | null => {
      if (visited.has(id)) return null;
      if (stack.has(id)) {
        const cycle = [...chain, id].join(' → ');
        return `Dependency cycle detected: ${cycle}`;
      }
      const plugin = this.plugins.get(id);
      if (!plugin) {
        return `Missing dependency "${id}" required by "${chain[chain.length - 1] ?? 'unknown'}".`;
      }
      stack.add(id);
      for (const dep of plugin.dependencies ?? []) {
        const errMsg = visit(dep, [...chain, id]);
        if (errMsg) return errMsg;
      }
      stack.delete(id);
      visited.add(id);
      order.push(id);
      return null;
    };

    for (const id of this.plugins.keys()) {
      const errMsg = visit(id, []);
      if (errMsg) return err(errMsg);
    }
    return ok(order);
  }
}
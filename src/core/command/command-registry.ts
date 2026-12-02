/**
 * CommandRegistry — discoverable, metadata-rich command bus.
 *
 * Commands are the canonical mechanism for invoking behavior across
 * the system. Every future command palette, automation endpoint, or AI integration will route through this
 * registry rather than calling module internals directly.
 *
 * The registry returns `Result` so callers must handle failure explicitly; commands never throw across the boundary.
 */

import { asEventName } from '../ids';
import type { CommandId } from '../ids';
import type { Result } from '../types';
import { err } from '../types';
import type { EventBus } from '../event-bus';
import type { Logger } from '../logger';
import type { HealthMonitor } from '../health';
import type { StoreDirectory } from './types';
import type { Command, CommandContext, CommandError } from './types';
import type { ServiceRegistry } from '../plugin';

export class CommandRegistry {
  private readonly commands = new Map<CommandId, Command<unknown[], unknown>>();
  private readonly bus: EventBus;
  private readonly logger: Logger;
  private readonly health: HealthMonitor;
  private readonly stores: StoreDirectory;
  private readonly serviceRegistry: ServiceRegistry | undefined;

  /**
   * @param bus Central event bus.
   * @param logger Logging utility.
   * @param health System health monitor.
   * @param stores Directory state manager.
   * @param serviceRegistry Optional dependency for system services (e.g., GlobeRendererService).
   */
  constructor(
    bus: EventBus,
    logger: Logger,
    health: HealthMonitor,
    stores: StoreDirectory,
    serviceRegistry?: ServiceRegistry // Accept the registry here
  ) {
    this.bus = bus;
    this.logger = logger;
    this.health = health;
    this.stores = stores;
    this.serviceRegistry = serviceRegistry;
  }

  // --------------------------------------------------------------------------
  // Registration
  // --------------------------------------------------------------------------

  /** Register a command. Overwrites any previous registration. */
  public register<TArgs extends unknown[], TResult>(
    command: Command<TArgs, TResult>,
  ): () => void {
    if (this.commands.has(command.id)) {
      // Log warning and throw or just return cleanup function handle existing/re-registering
      this.logger.warning(`Command "${command.id}" already registered.`);
    }

    this.commands.set(command.id, command as Command<unknown[], unknown>);
    this.bus.publish(asEventName('command:registered'), command.id);
    this.logger.debug(`Registered command "${command.id}".`, {
      category: command.metadata?.category,
    });

    return () => this.unregister(command.id);
  }

  /** Remove a previously registered command. */
  public unregister(id: CommandId): void {
    if (!this.commands.delete(id)) return;
    this.bus.publish(asEventName('command:unregistered'), id);
    this.logger.debug(`Unregistered command "${id}".`);
  }

  // --------------------------------------------------------------------------
  // Discovery
  // --------------------------------------------------------------------------

  public has(id: CommandId): boolean {
    return this.commands.has(id);
  }

  public get(id: CommandId): Command<unknown[], unknown> | undefined {
    return this.commands.get(id);
  }

  public list(): ReadonlyArray<Command<unknown[], unknown>> {
    return Array.from(this.commands.values());
  }

  public listVisible(): ReadonlyArray<Command<unknown[], unknown>> {
    return this.list().filter((c) => !c.metadata?.hidden);
  }

  public listByCategory(
    category: string,
  ): ReadonlyArray<Command<unknown[], unknown>> {
    return this.list().filter((c) => c.metadata?.category === category);
  }

  public listByTag(
    tag: string,
  ): ReadonlyArray<Command<unknown[], unknown>> {
    return this.list().filter((c) => c.metadata?.tags?.includes(tag));
  }

  public count(): number {
    return this.commands.size;
  }

  // --------------------------------------------------------------------------
  // Execution
  // --------------------------------------------------------------------------

  /**
   * Execute a command by id. The returned promise resolves to a
   * `Result` so callers must pattern-match the outcome.
   */
  public async execute<TArgs extends unknown[], TResult>(
    id: CommandId,
    args?: TArgs,
  ): Promise<Result<TResult, CommandError>> {
    const command = this.commands.get(id);
    if (!command) {
      const error: CommandError = {
        kind: 'not-found',
        message: `Command "${id}" is not registered.`,
      };
      this.logger.warning(`Command execution failed: not found "${id}".`);
      this.bus.publish(asEventName('command:executed'), id, error);
      return err(error);
    }

    const ctx: CommandContext = {
      bus: this.bus,
      logger: this.logger.createChild(`command:${id}`),
      health: this.health,
      stores: this.stores,
      services: this.serviceRegistry,
      signal: new AbortController().signal,
    };

    let result: Result<TResult, CommandError>;
    try {
      result = await (command.execute as (
        a: unknown[],
        c: CommandContext,
      ) => Promise<Result<TResult, CommandError>>)(args ?? [], ctx);
    } catch (cause) {
      const failure: CommandError = {
        kind: 'execution-failed',
        message: cause instanceof Error ? cause.message : String(cause),
        cause,
      };
      this.logger.error(`Command "${id}" threw: ${failure.message}`);
      result = err(failure);
    }

    // Notify the system that a command was attempted (even if it failed)
    this.bus.publish(asEventName('command:executed'), id, result as Result<unknown, CommandError>);
    return result;
  }


  /** Remove every registered command. */
  public clear(): void {
    for (const id of Array.from(this.commands.keys())) {
      this.unregister(id);
    }
  }
}
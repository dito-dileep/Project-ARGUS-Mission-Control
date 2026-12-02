/**
 * CoreEngine — composes every ARGUS subsystem into a single object.
 *
 * One `CoreEngine` instance owns one of each subsystem (event bus,
 * logger, health monitor, plugin manager, command registry,
 * diagnostics, service registry). Modules and React components obtain
 * a subsystem through a getter rather than constructing their own.
 *
 * Use the `installCore` / `getCore` accessor for app-wide access.
 * Construct `new CoreEngine()` directly in tests for isolation.
 */

import { EventBus } from './event-bus';
import { Logger } from './logger';
import { HealthMonitor } from './health';
import { CommandRegistry } from './command';
import type { StoreDirectory } from './command';
import { PluginManager } from './plugin';
import { ServiceRegistryImpl } from './plugin/service-registry';
import { DiagnosticsService } from './diagnostics';
import { Store } from './state';

import type {
  CommandEventMap,
} from './command';
import type {
  PluginEventMap,
  ServiceRegistry,
} from './plugin';
import type { LoggerEventMap } from './logger';
import type { DiagnosticsEventMap, RenderingEventMap } from './diagnostics';
import type { FrameworkEventMap } from './event-bus/framework-events';
import type { OrbitEventMap } from '../modules/orbit/types';
import type { CommandId, PluginId } from './ids';

/**
 * Typed event map spanning every subsystem. New event types are added
 * to the merged interface; consumers can subscribe with full type
 * safety across module boundaries.
 */
export interface CoreEventMap
  extends
    CommandEventMap,
    PluginEventMap,
    LoggerEventMap,
    DiagnosticsEventMap,
    RenderingEventMap,
    FrameworkEventMap,
    OrbitEventMap {
  // Reserved for future subsystems.
}

export interface CoreEngineOptions {
  /**
   * Whether to install the default console sink on the root logger.
   * Defaults to `true`. Tests typically disable it.
   */
  readonly installConsoleSink?: boolean;
}

export class CoreEngine {
  private readonly _eventBus: EventBus<CoreEventMap>;
  private readonly _logger: Logger;
  private readonly _health: HealthMonitor;
  private readonly _commands: CommandRegistry;
  private readonly _plugins: PluginManager;
  private readonly _diagnostics: DiagnosticsService;
  private readonly _services: ServiceRegistry;
  private readonly stores = new Map<string, Store<unknown>>();

  private initialized = false;
  private disposed = false;

  public constructor(options: CoreEngineOptions = {}) {
    const installSink = options.installConsoleSink ?? true;

    this._eventBus = new EventBus<CoreEventMap>();
    this._logger = new Logger('argus.core', this._eventBus);
    if (installSink) {
      this._logger.installConsoleSink();
    }
    this._health = new HealthMonitor();
    this._services = new ServiceRegistryImpl();

    const storeDirectory: StoreDirectory = {
      get: <T>(key: string): Store<T> | undefined =>
        this.stores.get(key) as Store<T> | undefined,
    };

    this._commands = new CommandRegistry(
      this._eventBus,
      this._logger,
      this._health,
      storeDirectory,
      this._services,
    );
    this._plugins = new PluginManager(
      this._eventBus,
      this._logger,
      this._commands,
      this._health,
      storeDirectory,
      this._services,
    );
    this._diagnostics = new DiagnosticsService(
      this._eventBus,
      this._plugins,
      this._commands,
      this._health,
    );
  }

  // --------------------------------------------------------------------------
  // Subsystem accessors
  // --------------------------------------------------------------------------

  public getEventBus(): EventBus<CoreEventMap> {
    return this._eventBus;
  }

  public getLogger(): Logger {
    return this._logger;
  }

  public getHealth(): HealthMonitor {
    return this._health;
  }

  public getCommands(): CommandRegistry {
    return this._commands;
  }

  public getPlugins(): PluginManager {
    return this._plugins;
  }

  public getDiagnostics(): DiagnosticsService {
    return this._diagnostics;
  }

  public getServices(): ServiceRegistry {
    return this._services;
  }

  /**
   * Get-or-create a named store. Stores are cached per key; the same
   * key always returns the same instance.
   */
  public getStore<T>(key: string, initial?: T): Store<T> {
    let store = this.stores.get(key);
    if (!store) {
      store = new Store<unknown>(initial ?? null) as Store<unknown>;
      this.stores.set(key, store);
    }
    return store as Store<T>;
  }

  // --------------------------------------------------------------------------
  // Lifecycle
  // --------------------------------------------------------------------------

  public initialize(): void {
    if (this.initialized) return;
    this.initialized = true;
    this._logger.info('Core engine initialized.', {
      version: '0.1.0',
    });
    this._health.register('argus.core', () => ({
      id: 'argus.core',
      status: 'healthy',
      message: 'Core engine nominal.',
      timestamp: Date.now(),
    }));
  }

  public async shutdown(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;

    await this._plugins.stopAll();
    this._eventBus.clear();
    this._logger.info('Core engine shut down.');
  }

  // --------------------------------------------------------------------------
  // Convenience accessors used by the React `useCore` hook.
  // --------------------------------------------------------------------------

  public get isInitialized(): boolean {
    return this.initialized;
  }

  public get isDisposed(): boolean {
    return this.disposed;
  }
}

// --------------------------------------------------------------------------
// Singleton accessor
// --------------------------------------------------------------------------

let installedCore: CoreEngine | undefined;

/**
 * Install a `CoreEngine` as the process-wide singleton. Subsequent
 * calls replace the previous instance and return it (so callers can
 * restore it if needed, e.g. across HMR boundaries).
 */
export function installCore(options?: CoreEngineOptions): CoreEngine {
  const core = new CoreEngine(options);
  core.initialize();
  installedCore = core;
  return core;
}

export function getCore(): CoreEngine {
  if (!installedCore) {
    throw new Error(
      'ARGUS core: getCore() called before installCore(). ' +
        'Call installCore() once during application bootstrap.',
    );
  }
  return installedCore;
}

export function hasCore(): boolean {
  return installedCore !== undefined;
}

export async function shutdownCore(): Promise<void> {
  if (!installedCore) return;
  const core = installedCore;
  installedCore = undefined;
  await core.shutdown();
}

export function makeCommandId(value: string): CommandId {
  return value as unknown as CommandId;
}

export function makePluginId(value: string): PluginId {
  return value as unknown as PluginId;
}
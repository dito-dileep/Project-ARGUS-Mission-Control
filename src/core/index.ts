/**
 * Public surface of the ARGUS Core Engine.
 *
 * Every consumer of the core should import from this barrel — never
 * reach into individual subsystem modules. This keeps the public
 * API auditable and refactor-safe.
 */

// --------------------------------------------------------------------------
// Engine + singleton
// --------------------------------------------------------------------------

export {
  CoreEngine,
  installCore,
  getCore,
  hasCore,
  shutdownCore,
  makeCommandId,
  makePluginId,
} from './core';
export type { CoreEngineOptions, CoreEventMap } from './core';

// --------------------------------------------------------------------------
// Subsystem classes
// --------------------------------------------------------------------------

export { EventBus } from './event-bus';
export { Logger, defaultConsoleSink } from './logger';
export { HealthMonitor, HEALTH_PRIORITY } from './health';
export { CommandRegistry } from './command';
export { PluginManager, createPluginContext, ServiceRegistryImpl } from './plugin';
export { DiagnosticsService } from './diagnostics';
export { Store } from './state';
export type { EqualityFn } from './state';

// --------------------------------------------------------------------------
// React adapter
// --------------------------------------------------------------------------

export { useStore, useStoreValue, useCore } from './state';

// --------------------------------------------------------------------------
// IDs
// --------------------------------------------------------------------------

export {
  asPluginId,
  asCommandId,
  asEventName,
  WILDCARD_EVENT,
} from './ids';
export type { PluginId, CommandId, EventName } from './ids';

// --------------------------------------------------------------------------
// Result utility
// --------------------------------------------------------------------------

export type { Result } from './types';
export { ok, err, isOk, isErr, mapResult } from './types';

// --------------------------------------------------------------------------
// Subsystem types
// --------------------------------------------------------------------------

export type {
  EventMap,
  Listener,
  WildcardListener,
  Subscription,
} from './event-bus';

export type { LogLevel, LogEntry, LoggerSink, LoggerEventMap, LoggerBus } from './logger';

export type { HealthStatus, HealthReport, HealthProvider } from './health';

export type {
  Command,
  CommandContext,
  CommandError,
  CommandMetadata,
  CommandEventMap,
  StoreDirectory,
} from './command';

export type {
  Plugin,
  PluginContext,
  PluginState,
  PluginStatus,
  PluginEventMap,
  ServiceRegistry,
} from './plugin';

export type { DiagnosticsSnapshot, DiagnosticsEventMap } from './diagnostics';

export type { Updater, StateListener } from './state';
/**
 * Factory for the per-plugin context object.
 *
 * Plugin contexts are fresh objects per plugin but share the
 * `EventBus`, `Logger`, `CommandRegistry`, `HealthMonitor` and
 * `ServiceRegistry` instances from the CoreEngine.
 */

import type { PluginContext, Plugin, ServiceRegistry } from './types';
import type { EventBus } from '../event-bus';
import type { Logger } from '../logger';
import type { CommandRegistry, StoreDirectory } from '../command';
import type { HealthMonitor } from '../health';
import { Store } from '../state';

export function createPluginContext(
  plugin: Plugin,
  bus: EventBus,
  logger: Logger,
  commands: CommandRegistry,
  health: HealthMonitor,
  stores: StoreDirectory,
  services: ServiceRegistry,
): PluginContext {
  const scopedLogger = logger.createChild(`plugin:${plugin.id}`);
  return {
    bus,
    logger: scopedLogger,
    commands,
    health,
    stores,
    services,
    state: new Store<unknown>(null),
  };
}
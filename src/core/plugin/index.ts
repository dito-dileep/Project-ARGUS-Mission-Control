/**
 * Public surface of the plugin subsystem.
 */

export { PluginManager } from './plugin-manager';
export { createPluginContext } from './plugin-context';
export { ServiceRegistryImpl } from './service-registry';
export type {
  Plugin,
  PluginContext,
  PluginState,
  PluginStatus,
  PluginEventMap,
  ServiceRegistry,
} from './types';
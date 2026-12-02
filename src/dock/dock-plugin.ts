/**
 * DockPlugin — installs the dock service into the core engine's
 * service registry.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import { createDockService } from './dock-service';
import type { DockService } from './types';

export const DOCK_PLUGIN_ID = asPluginId('argus.dock');

export const DOCK_SERVICE_ID = 'argus.dock.service';

export const dockPlugin: Plugin = {
  id: DOCK_PLUGIN_ID,
  name: 'Docking System',
  version: '0.1.0',

  start(ctx): void {
    const service = createDockService({
      bus: ctx.bus,
      logger: ctx.logger,
    });
    ctx.services.register<DockService>(DOCK_SERVICE_ID, service);
    ctx.logger.info('Dock service installed.');
  },
};
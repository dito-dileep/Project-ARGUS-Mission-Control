/**
 * WindowPlugin — installs the window manager service into the core
 * engine's service registry.
 *
 * The plugin owns the service instance; consumers go through
 * `useWindows()` rather than constructing one themselves.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import { createWindowService } from './window-service';
import type { WindowService } from './types';

export const WINDOW_PLUGIN_ID = asPluginId('argus.windows');

export const WINDOW_SERVICE_ID = 'argus.windows.service';

export const windowPlugin: Plugin = {
  id: WINDOW_PLUGIN_ID,
  name: 'Window Manager',
  version: '0.1.0',

  start(ctx): void {
    const service = createWindowService({
      bus: ctx.bus,
      logger: ctx.logger,
      zBase: 100,
    });
    ctx.services.register<WindowService>(WINDOW_SERVICE_ID, service);
    ctx.logger.info('Window manager installed.');
  },
};
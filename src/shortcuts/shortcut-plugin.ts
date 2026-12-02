/**
 * ShortcutPlugin — installs the shortcut manager into the core.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import { createShortcutService } from './shortcut-service';
import type { ShortcutService } from './types';

export const SHORTCUT_PLUGIN_ID = asPluginId('argus.shortcuts');

export const SHORTCUT_SERVICE_ID = 'argus.shortcuts.service';

export const shortcutPlugin: Plugin = {
  id: SHORTCUT_PLUGIN_ID,
  name: 'Keyboard Shortcut Manager',
  version: '0.1.0',

  start(ctx): void {
    const service = createShortcutService({
      bus: ctx.bus,
      logger: ctx.logger,
    });
    ctx.services.register<ShortcutService>(SHORTCUT_SERVICE_ID, service);
    ctx.logger.info('Shortcut service installed.');

    // Wire shortcut dispatch through the CommandRegistry via the bus.
    ctx.bus.subscribe('shortcut:triggered' as never, ((...args: unknown[]) => {
      const [, commandId] = args as [string, string];
      void ctx.commands.execute(commandId as never, []);
    }) as never);
  },

  stop(): void {
    /* listener cleaned up by browser on shutdown */
  },
};
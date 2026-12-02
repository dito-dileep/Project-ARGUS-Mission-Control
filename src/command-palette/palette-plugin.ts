/**
 * PalettePlugin — installs the command palette service.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import { createPaletteService } from './palette-service';
import type { PaletteService } from './types';

export const PALETTE_PLUGIN_ID = asPluginId('argus.command-palette');

export const PALETTE_SERVICE_ID = 'argus.command-palette.service';

export const palettePlugin: Plugin = {
  id: PALETTE_PLUGIN_ID,
  name: 'Command Palette',
  version: '0.1.0',

  start(ctx): void {
    const service = createPaletteService({
      bus: ctx.bus,
      logger: ctx.logger,
      commands: ctx.commands,
    });
    ctx.services.register<PaletteService>(PALETTE_SERVICE_ID, service);
    ctx.logger.info('Command palette service installed.');
  },
};
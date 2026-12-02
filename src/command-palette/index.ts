/**
 * Public surface of the command palette subsystem.
 */

export {
  PaletteServiceImpl,
  createPaletteService,
} from './palette-service';
export {
  palettePlugin,
  PALETTE_PLUGIN_ID,
  PALETTE_SERVICE_ID,
} from './palette-plugin';
export {
  CommandPalette,
} from './CommandPalette';
export type { CommandPaletteProps } from './CommandPalette';
export {
  makeOpenPaletteCommand,
  commandMetadata,
} from './helpers';
export { asRecentEntryId } from './types';
export type {
  PaletteEntry,
  PaletteConfig,
  PaletteListener,
  PaletteService,
  PaletteServiceOptions,
  CommandPaletteEventMap,
  RecentEntryId,
} from './types';
/**
 * ThemePlugin — installs the theme manager into the core engine's
 * service registry.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import {
  createThemeManager,
  THEME_SERVICE_ID,
} from './theme-manager';
import type { ThemeManager as ThemeManagerType } from './theme-manager';

export const THEME_PLUGIN_ID = asPluginId('argus.theme');

export { THEME_SERVICE_ID };

export const themePlugin: Plugin = {
  id: THEME_PLUGIN_ID,
  name: 'Theme Engine',
  version: '0.1.0',

  start(ctx): void {
    const manager = createThemeManager(ctx.bus, ctx.logger);
    ctx.services.register<ThemeManagerType>(THEME_SERVICE_ID, manager);
    ctx.logger.info('Theme engine installed.');
  },
};
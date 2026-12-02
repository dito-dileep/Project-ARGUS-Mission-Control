/**
 * Public surface of the theme subsystem.
 *
 * Other subsystems (window manager, command palette, dock, status bar,
 * persistence) consume tokens through CSS variables written by the
 * `ThemeManager` — never hardcode colors.
 */

export {
  ThemeManager,
  createThemeManager,
  THEME_SERVICE_ID,
} from './theme-manager';
export { themePlugin, THEME_PLUGIN_ID } from './theme-plugin';
export type {
  ThemeManagerOptions,
  ApplyThemeOptions,
} from './theme-manager';

export { DARK_THEME, LIGHT_THEME, BUILT_IN_THEMES } from './themes';

export {
  asThemeId,
  DARK_THEME_ID,
  LIGHT_THEME_ID,
  SYSTEM_DEFAULT_THEME_ID,
} from './types';
export type {
  ThemeId,
  ThemeDefinition,
  ThemeMode,
  ThemeToken,
  ThemeTokenGroup,
  ThemeListener,
  ThemeError,
  ThemeSwitchResult,
  ThemeEventMap,
  ThemeEventName,
} from './types';
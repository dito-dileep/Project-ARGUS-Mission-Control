/**
 * Public surface of the configuration layer.
 *
 * Anything that needs to read app-wide settings (name, version, theme,
 * feature flags) should import from this barrel — never reach into
 * individual config modules.
 */

export {
  APP_NAME,
  APP_TAGLINE,
  APP_DESCRIPTION,
  APP_VERSION,
  APP_VERSION_LABEL,
  APP_BUILD_STAGE,
  APP_FULL_VERSION,
} from './app';

export { THEME, type ThemeMode, type ConfigProviderProps } from './theme';

export { FEATURE_FLAGS, type FeatureFlags } from './features';

export {
  LAYOUT,
  LAYOUT_ZONES,
  type LayoutConfig,
  type LayoutZone,
} from './layout';

export {
  MODULE_REGISTRY,
  type ModuleDescriptor,
  type ModuleId,
} from './modules';
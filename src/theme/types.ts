/**
 * Theme engine — public types.
 *
 * A theme is a flat, immutable map of CSS-token names to string values.
 * Themes are applied by writing the values onto `document.documentElement`
 * under a CSS custom property prefix (default `--color-`).
 *
 * Themes NEVER contain component logic — they describe the visual
 * language, not the components.
 */

import type { EventName } from '../core/ids';

/**
 * Stable identifier for a registered theme.
 * Distinct from the display name so themes can be renamed without
 * invalidating persisted preferences.
 */
export type ThemeId = string & { readonly __brand: 'ThemeId' };

/** Construct a branded `ThemeId`. */
export function asThemeId(value: string): ThemeId {
  return value as ThemeId;
}

/**
 * A token is a single CSS-variable assignment.
 * Keys map directly to CSS custom property names (e.g. `bg-base` → `--color-bg-base`).
 */
export type ThemeToken = string;

/**
 * A theme is a flat object mapping a token suffix to a CSS value.
 *
 * Example: `{ 'bg-base': '#05070b', 'text-primary': '#e6ebf2' }`.
 */
export interface ThemeDefinition {
  readonly id: ThemeId;
  readonly name: string;
  readonly mode: ThemeMode;
  readonly tokens: Readonly<Record<string, ThemeToken>>;
}

/** Dark or light theme. Drives the `color-scheme` CSS property. */
export type ThemeMode = 'dark' | 'light';

/**
 * Result of a theme switch attempt. Themes never throw across the
 * boundary — failures return a `ThemeError` instead.
 */
export type ThemeSwitchResult =
  | { readonly ok: true; readonly previous: ThemeId }
  | { readonly ok: false; readonly error: ThemeError };

/** Categorised failure modes for theme operations. */
export type ThemeError =
  | { readonly kind: 'unknown-theme'; readonly id: ThemeId }
  | { readonly kind: 'already-active'; readonly id: ThemeId }
  | { readonly kind: 'no-default' };

/** Listener invoked whenever the active theme changes. */
export type ThemeListener = (active: ThemeDefinition, previous: ThemeDefinition) => void;

/**
 * Events the theme manager publishes on the event bus.
 * Plugins may subscribe to react to theme switches (e.g. refresh
 * their canvas, re-render custom charts).
 */
export interface ThemeEventMap extends Record<string, unknown[]> {
  'theme:registered': [ThemeId];
  'theme:unregistered': [ThemeId];
  'theme:activated': [ThemeId, ThemeId]; // [newId, previousId]
  'theme:default-changed': [ThemeId];
}

/** Canonical names of well-known token groups. */
export type ThemeTokenGroup =
  | 'surface'
  | 'border'
  | 'text'
  | 'accent'
  | 'status'
  | 'space'
  | 'radius'
  | 'font-size'
  | 'font-weight'
  | 'line-height'
  | 'letter-spacing'
  | 'shadow'
  | 'motion'
  | 'layout'
  | 'z-index';

/** Built-in theme identifier constants. */
export const DARK_THEME_ID: ThemeId = asThemeId('argus.dark');
export const LIGHT_THEME_ID: ThemeId = asThemeId('argus.light');
export const SYSTEM_DEFAULT_THEME_ID: ThemeId = DARK_THEME_ID;

/**
 * Event name type re-export so consumers may type their handlers.
 */
export type ThemeEventName = EventName;
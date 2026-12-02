/**
 * ThemeManager — orchestrates theme registration, activation and persistence.
 *
 * The manager writes a theme's tokens onto `document.documentElement` as
 * CSS custom properties (prefixed `--color-` by default). It owns the
 * active-theme store; everything else reads from there.
 *
 * The manager publishes lifecycle events on the bus so other subsystems
 * (window chrome, command palette, status bar) can react without coupling.
 */

import { asEventName } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import { BUILT_IN_THEMES } from './themes';
import {
  DARK_THEME_ID,
  SYSTEM_DEFAULT_THEME_ID,
} from './types';
import type {
  ThemeDefinition,
  ThemeError,
  ThemeEventMap,
  ThemeId,
  ThemeListener,
  ThemeSwitchResult,
} from './types';

/**
 * Service registry key for the theme manager. Public so consumers
 * and tests can resolve the singleton without importing the
 * plugin module.
 */
export const THEME_SERVICE_ID = 'argus.theme.service';

/**
 * Options for `applyTheme()`. Useful for tests and the boot path that
 * wants to suppress the bus publish (e.g. during initial paint).
 */
export interface ApplyThemeOptions {
  /** Publish `theme:activated` on the bus. Defaults to `true`. */
  readonly publish?: boolean;
}

/**
 * Configuration passed to the constructor. The manager is constructed
 * lazily by the bootstrap layer (`installThemeManager`) but may also be
 * instantiated directly in tests.
 */
export interface ThemeManagerOptions {
  readonly bus: EventBus<ThemeEventMap>;
  readonly logger: Logger;
  /** Default theme id activated on boot when no persisted choice exists. */
  readonly defaultThemeId?: ThemeId;
}

export class ThemeManager {
  private readonly bus: EventBus<ThemeEventMap>;
  private readonly logger: Logger;
  private readonly themes = new Map<ThemeId, ThemeDefinition>();
  private readonly listeners = new Set<ThemeListener>();
  private activeThemeId: ThemeId | undefined;
  private defaultThemeId: ThemeId;

  public constructor(options: ThemeManagerOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.defaultThemeId = options.defaultThemeId ?? SYSTEM_DEFAULT_THEME_ID;
    for (const theme of BUILT_IN_THEMES) {
      this.themes.set(theme.id, theme);
    }
  }

  // --------------------------------------------------------------------------
  // Registration
  // --------------------------------------------------------------------------

  /** Register a custom theme. Overwrites a previous registration under the same id. */
  public register(theme: ThemeDefinition): () => void {
    this.themes.set(theme.id, theme);
    this.bus.publish(asEventName('theme:registered'), theme.id);
    this.logger.debug(`Theme "${theme.id}" registered.`, {
      name: theme.name,
      mode: theme.mode,
    });
    return () => this.unregister(theme.id);
  }

  /** Remove a theme. Safe when the theme is not registered. */
  public unregister(id: ThemeId): void {
    if (!this.themes.delete(id)) return;
    this.bus.publish(asEventName('theme:unregistered'), id);
    this.logger.debug(`Theme "${id}" unregistered.`);
  }

  // --------------------------------------------------------------------------
  // Discovery
  // --------------------------------------------------------------------------

  public has(id: ThemeId): boolean {
    return this.themes.has(id);
  }

  public get(id: ThemeId): ThemeDefinition | undefined {
    return this.themes.get(id);
  }

  public list(): ReadonlyArray<ThemeDefinition> {
    return Array.from(this.themes.values());
  }

  public count(): number {
    return this.themes.size;
  }

  /** Currently active theme. `undefined` until `activate()` succeeds. */
  public getActiveId(): ThemeId | undefined {
    return this.activeThemeId;
  }

  /** Currently active theme object. `undefined` until `activate()` succeeds. */
  public getActive(): ThemeDefinition | undefined {
    return this.activeThemeId ? this.themes.get(this.activeThemeId) : undefined;
  }

  // --------------------------------------------------------------------------
  // Activation
  // --------------------------------------------------------------------------

  /**
   * Activate a theme by id. Writes tokens onto `documentElement` and
   * publishes `theme:activated` on the bus. Returns `ThemeSwitchResult`
   * so callers must handle failure explicitly.
   */
  public activate(
    id: ThemeId,
    options: ApplyThemeOptions = {},
  ): ThemeSwitchResult {
    const publish = options.publish ?? true;

    const theme = this.themes.get(id);
    if (!theme) {
      this.logger.warning(`Cannot activate unknown theme "${id}".`);
      return { ok: false, error: { kind: 'unknown-theme', id } };
    }
    if (this.activeThemeId === id) {
      return { ok: false, error: { kind: 'already-active', id } };
    }

    const previous = this.activeThemeId;
    this.applyToDocument(theme);
    this.activeThemeId = id;

    this.notifyListeners(theme, previous);

    if (publish) {
      this.bus.publish(
        asEventName('theme:activated'),
        id,
        previous ?? id,
      );
    }
    this.logger.info(`Theme activated: "${theme.name}" (${theme.mode}).`);
    return { ok: true, previous: previous ?? id };
  }

  /**
   * Activate a theme from its definition (registers if absent). Used by
   * the persistence layer when restoring an arbitrary theme id.
   */
  public ensureActive(id: ThemeId): ThemeSwitchResult {
    if (!this.themes.has(id)) {
      const fallback = this.themes.get(this.defaultThemeId);
      if (!fallback) {
        return { ok: false, error: { kind: 'no-default' } };
      }
      this.logger.warning(
        `Persisted theme "${id}" missing — falling back to default.`,
      );
      return this.activate(fallback.id);
    }
    return this.activate(id);
  }

  /** Update the default theme used by `ensureActive` when no active theme exists. */
  public setDefault(id: ThemeId): ThemeSwitchResult {
    if (!this.themes.has(id)) {
      this.logger.warning(`Cannot set unknown theme "${id}" as default.`);
      return { ok: false, error: { kind: 'unknown-theme', id } };
    }
    this.defaultThemeId = id;
    this.bus.publish(asEventName('theme:default-changed'), id);
    this.logger.debug(`Default theme set to "${id}".`);
    return { ok: true, previous: this.activeThemeId ?? id };
  }

  public getDefaultId(): ThemeId {
    return this.defaultThemeId;
  }

  // --------------------------------------------------------------------------
  // Listeners
  // --------------------------------------------------------------------------

  /** Subscribe to theme switches. Returns an unsubscribe handle. */
  public subscribe(listener: ThemeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // --------------------------------------------------------------------------
  // Boot helpers
  // --------------------------------------------------------------------------

  /**
   * One-time activation called from the bootstrap layer. Activates the
   * default theme (or the persisted one if provided) without publishing
   * `theme:activated` — the bootstrap publish is its own concern.
   */
  public bootstrap(persistedThemeId?: ThemeId): ThemeError | undefined {
    const target = persistedThemeId ?? this.defaultThemeId;
    const theme = this.themes.get(target) ?? this.themes.get(SYSTEM_DEFAULT_THEME_ID);
    if (!theme) {
      const error: ThemeError = { kind: 'no-default' };
      this.logger.error('Theme bootstrap failed: no default theme available.');
      return error;
    }
    const result = this.ensureActive(theme.id);
    if (!result.ok) {
      this.logger.error(`Theme bootstrap failed for "${target}".`, {
        error: result.error,
      });
      return result.error;
    }
    this.applyToDocument(theme);
    this.activeThemeId = theme.id;
    return undefined;
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private applyToDocument(theme: ThemeDefinition): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    for (const [token, value] of Object.entries(theme.tokens)) {
      root.style.setProperty(`--color-${token}`, value);
    }
    root.dataset.themeId = theme.id;
    root.dataset.themeMode = theme.mode;
    root.style.colorScheme = theme.mode;
  }

  private notifyListeners(
    next: ThemeDefinition,
    previousId: ThemeId | undefined,
  ): void {
    if (!previousId) return;
    const previous = this.themes.get(previousId);
    if (!previous) return;
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(next, previous);
      } catch (cause) {
        this.logger.warning(`Theme listener threw: ${String(cause)}`);
      }
    }
  }
}

/**
 * Build the default theme manager wired to the core event bus.
 * Tests construct `ThemeManager` directly; the application uses this.
 */
export function createThemeManager(
  bus: EventBus<ThemeEventMap>,
  logger: Logger,
): ThemeManager {
  return new ThemeManager({ bus, logger, defaultThemeId: DARK_THEME_ID });
}
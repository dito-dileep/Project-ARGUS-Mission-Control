/**
 * React hook bridging the ThemeManager service to components.
 *
 * Components never import the theme manager directly — they pull it
 * from the service registry via this hook so the source of truth
 * (the bootstrap layer) is the only place that constructs it.
 */

import { useCallback, useSyncExternalStore } from 'react';
import { useCore } from '@core/state/hooks';
import { THEME_SERVICE_ID } from './theme-plugin';
import type { ThemeManager } from './theme-manager';
import type { ThemeId, ThemeSwitchResult } from './types';

export function useThemeManager(): ThemeManager | undefined {
  return useCore().getServices().get<ThemeManager>(THEME_SERVICE_ID);
}

/**
 * Subscribe to the active theme id and return a typed re-activate helper.
 * Returns `undefined` for the id when no theme is active yet.
 */
export function useActiveTheme(): {
  readonly id: ThemeId | undefined;
  readonly activate: (id: ThemeId) => ThemeSwitchResult;
} {
  const manager = useThemeManager();
  const subscribe = useCallback(
    (notify: () => void) => manager?.subscribe(() => notify()) ?? ((): void => undefined),
    [manager],
  );
  const getSnapshot = useCallback(
    (): ThemeId | undefined => manager?.getActiveId(),
    [manager],
  );
  const id = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const activate = useCallback(
    (next: ThemeId) => manager?.activate(next) ?? { ok: false, error: { kind: 'no-default' } },
    [manager],
  );
  return { id, activate };
}
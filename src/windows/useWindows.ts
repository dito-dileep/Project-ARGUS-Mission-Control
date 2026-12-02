/**
 * React adapter for the window manager.
 *
 * Hooks always run unconditionally; consumers that may not have a
 * window service installed see `null` rather than throwing.
 */

import { useCallback, useSyncExternalStore } from 'react';
import { useCore } from '../core/state/hooks';
import type { WindowService, WindowRecord, WindowId } from './types';
import { WINDOW_SERVICE_ID } from './window-plugin';

export function useWindows(): WindowService | null {
  const core = useCore();
  return core.getServices().get<WindowService>(WINDOW_SERVICE_ID) ?? null;
}

const EMPTY: ReadonlyArray<WindowRecord> = Object.freeze([]);

export function useWindowStack(): ReadonlyArray<WindowRecord> {
  const core = useCore();
  const service = core.getServices().get<WindowService>(WINDOW_SERVICE_ID);
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!service) return () => undefined;
      return service.subscribe(() => notify());
    },
    [service],
  );
  const getSnapshot = useCallback(
    (): ReadonlyArray<WindowRecord> => (service ? service.list() : EMPTY),
    [service],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useFocusedWindow(): WindowRecord | undefined {
  const stack = useWindowStack();
  return stack.find((w) => w.focused);
}

export function useWindow(id: WindowId | undefined): WindowRecord | undefined {
  const stack = useWindowStack();
  if (!id) return undefined;
  return stack.find((w) => w.id === id);
}
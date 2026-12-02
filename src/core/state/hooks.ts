/**
 * React hooks that bridge `Store<T>` to components.
 *
 * Implemented with `useSyncExternalStore` so they are concurrent-safe
 * and tear-free.
 */

import { useCallback, useSyncExternalStore } from 'react';
import type { Store } from './store';
import { getCore } from '../core';
import type { CoreEngine } from '../core';

/**
 * React hook returning the installed `CoreEngine`. Throws during
 * render if `installCore()` has not been called yet.
 */
export function useCore(): CoreEngine {
  return getCore();
}

/**
 * Subscribe to a `Store<T>`. If a `selector` is provided, the hook
 * returns the selected slice and only re-renders when the slice
 * changes per `Object.is`.
 */
export function useStore<T, S = T>(
  store: Store<T>,
  selector: (snapshot: T) => S = (s) => s as unknown as S,
): S {
  const subscribe = useCallback(
    (notify: () => void) => store.subscribe(() => notify()),
    [store],
  );

  const getSnapshot = useCallback(() => selector(store.getSnapshot()), [
    store,
    selector,
  ]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Subscribe to the entire snapshot. Use sparingly — prefer `useStore`
 * with a selector to keep renders narrow.
 */
export function useStoreValue<T>(store: Store<T>): T {
  return useStore(store);
}

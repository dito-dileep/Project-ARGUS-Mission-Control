/**
 * Store — typed observable container used as the global state layer.
 *
 * `Store<T>` is intentionally tiny: it exposes `getSnapshot`,
 * `subscribe`, `set`, and `update`. The contract is identical to
 * React 18's `useSyncExternalStore`, so React integration needs no
 * adapter glue.
 *
 * Snapshots are compared with `Object.is` by default; pass a custom
 * comparator to derive equality for derived/computed data.
 */

import type { StateListener, Updater } from './types';

export type EqualityFn<T> = (a: T, b: T) => boolean;

export class Store<T> {
  private current: T;
  private equals: EqualityFn<T>;
  private readonly listeners = new Set<StateListener<T>>();

  public constructor(initial: T, equals: EqualityFn<T> = Object.is) {
    this.current = initial;
    this.equals = equals;
  }

  /** Current snapshot. Identical reference until next mutation. */
  public getSnapshot(): T {
    return this.current;
  }

  /**
   * Register a listener invoked synchronously after every successful
   * mutation. Returns an unsubscribe handle.
   */
  public subscribe(listener: StateListener<T>): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Replace the snapshot if `equals(new, current)` returns false. */
  public set(next: T): void {
    if (this.equals(this.current, next)) return;
    const previous = this.current;
    this.current = next;
    this.notify(previous);
  }

  /** Apply an updater function and notify on change. */
  public update(updater: Updater<T>): void {
    this.set(updater(this.current));
  }

  /** Replace the equality comparator. */
  public setEquality(equals: EqualityFn<T>): void {
    this.equals = equals;
  }

  /** Number of active listeners. */
  public listenerCount(): number {
    return this.listeners.size;
  }

  private notify(previous: T): void {
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(this.current, previous);
      } catch {
        /* swallow listener errors so a single bad subscriber cannot
           break the store; consumers can subscribe via the bus instead */
      }
    }
  }
}

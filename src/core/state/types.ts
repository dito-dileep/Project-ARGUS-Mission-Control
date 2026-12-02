/**
 * Public types for the global state subsystem.
 */

/**
 * Function that receives the latest snapshot and returns the next one.
 * Pure — must not mutate the previous snapshot.
 */
export type Updater<T> = (current: T) => T;

/** Listener invoked synchronously after every successful mutation. */
export type StateListener<T> = (snapshot: T, previous: T) => void;

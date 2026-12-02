/**
 * Public surface of the global state subsystem.
 */

export { Store } from './store';
export type { EqualityFn } from './store';
export type { Updater, StateListener } from './types';
export { useStore, useStoreValue, useCore } from './hooks';

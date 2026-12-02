/**
 * Persistence subsystem — public types.
 *
 * The persistence layer is a swap-in interface so future cloud sync
 * can replace `LocalStoragePersistence` without touching callers.
 * The interface is intentionally narrow: get / set / remove /
 * subscribe. Anything beyond that lives in higher layers.
 */

import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';

/** Stable identifier for a persisted namespace. */
export type PersistenceNamespace = string & { readonly __brand: 'PersistenceNamespace' };

/** Cast a plain string into a `PersistenceNamespace`. */
export function asPersistenceNamespace(value: string): PersistenceNamespace {
  return value as PersistenceNamespace;
}

/** Result of a get/set/remove call. */
export type PersistenceResult<T> =
  | { readonly ok: true; readonly value: T | undefined }
  | { readonly ok: false; readonly error: PersistenceError };

/** Failure modes. */
export type PersistenceError =
  | { readonly kind: 'unavailable'; readonly reason: string }
  | { readonly kind: 'serialise'; readonly reason: string }
  | { readonly kind: 'deserialise'; readonly reason: string }
  | { readonly kind: 'quota-exceeded' }
  | { readonly kind: 'unknown'; readonly reason: string };

/** Listener invoked on every persistence mutation in a namespace. */
export type PersistenceListener<T> = (key: string, value: T | undefined) => void;

/** Per-namespace facade. */
export interface PersistenceBucket<T> {
  readonly namespace: PersistenceNamespace;
  get(key: string): T | undefined;
  set(key: string, value: T): PersistenceResult<void>;
  remove(key: string): PersistenceResult<void>;
  clear(): PersistenceResult<void>;
  keys(): ReadonlyArray<string>;
  subscribe(listener: PersistenceListener<T>): () => void;
}

/** Public service surface. */
export interface PersistenceService {
  /** Acquire a typed bucket for a namespace. */
  bucket<T>(namespace: PersistenceNamespace): PersistenceBucket<T>;
  /** Get a raw string value (without deserialisation). */
  rawGet(namespace: PersistenceNamespace, key: string): string | null;
  /** Set a raw string value. */
  rawSet(namespace: PersistenceNamespace, key: string, value: string): PersistenceResult<void>;
  /** Remove a raw key. */
  rawRemove(namespace: PersistenceNamespace, key: string): PersistenceResult<void>;
  /** Total size in bytes (best-effort). */
  size(): number;
  /** Flush any pending writes (no-op for synchronous backends). */
  flush(): Promise<void>;
}

/** Construction options. */
export interface PersistenceServiceOptions {
  readonly bus: EventBus<PersistenceEventMap>;
  readonly logger: Logger;
  /** Backend — defaults to `LocalStoragePersistence`. */
  readonly backend?: PersistenceBackend;
}

export interface PersistenceBackend {
  readonly id: string;
  read(namespace: PersistenceNamespace, key: string): string | null;
  write(namespace: PersistenceNamespace, key: string, value: string): PersistenceResult<void>;
  remove(namespace: PersistenceNamespace, key: string): PersistenceResult<void>;
  clear(namespace: PersistenceNamespace): PersistenceResult<void>;
  keys(namespace: PersistenceNamespace): ReadonlyArray<string>;
  size(): number;
}

export interface PersistenceEventMap extends Record<string, unknown[]> {
  'persistence:written': [PersistenceNamespace, string];
  'persistence:removed': [PersistenceNamespace, string];
  'persistence:cleared': [PersistenceNamespace];
  'persistence:flushed': [];
}
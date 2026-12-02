/**
 * Local-storage persistence backend.
 *
 * Reads and writes `localStorage`. Safe in environments where
 * `localStorage` is unavailable — every call degrades to a typed
 * error result rather than throwing.
 */

import type {
  PersistenceBackend,
  PersistenceError,
  PersistenceNamespace,
  PersistenceResult,
} from './types';

const PREFIX = 'argus.v1:';

function keyOf(namespace: PersistenceNamespace, key: string): string {
  return `${PREFIX}${namespace}:${key}`;
}

function namespaceOf(namespace: PersistenceNamespace): string {
  return `${PREFIX}${namespace}:`;
}

export class LocalStoragePersistence implements PersistenceBackend {
  public readonly id = 'local-storage';

  public read(namespace: PersistenceNamespace, key: string): string | null {
    try {
      return globalThis.localStorage?.getItem(keyOf(namespace, key)) ?? null;
    } catch {
      return null;
    }
  }

  public write(
    namespace: PersistenceNamespace,
    key: string,
    value: string,
  ): PersistenceResult<void> {
    try {
      globalThis.localStorage?.setItem(keyOf(namespace, key), value);
      return { ok: true, value: undefined };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      if (/quota/i.test(reason)) {
        const err: PersistenceError = { kind: 'quota-exceeded' };
        return { ok: false, error: err };
      }
      const err: PersistenceError = { kind: 'unknown', reason };
      return { ok: false, error: err };
    }
  }

  public remove(namespace: PersistenceNamespace, key: string): PersistenceResult<void> {
    try {
      globalThis.localStorage?.removeItem(keyOf(namespace, key));
      return { ok: true, value: undefined };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const err: PersistenceError = { kind: 'unknown', reason };
      return { ok: false, error: err };
    }
  }

  public clear(namespace: PersistenceNamespace): PersistenceResult<void> {
    try {
      const prefix = namespaceOf(namespace);
      const storage = globalThis.localStorage;
      if (!storage) return { ok: true, value: undefined };
      const toRemove: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k && k.startsWith(prefix)) toRemove.push(k);
      }
      for (const k of toRemove) storage.removeItem(k);
      return { ok: true, value: undefined };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const err: PersistenceError = { kind: 'unknown', reason };
      return { ok: false, error: err };
    }
  }

  public keys(namespace: PersistenceNamespace): ReadonlyArray<string> {
    try {
      const storage = globalThis.localStorage;
      if (!storage) return [];
      const prefix = namespaceOf(namespace);
      const out: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (!k || !k.startsWith(prefix)) continue;
        out.push(k.slice(prefix.length));
      }
      return out;
    } catch {
      return [];
    }
  }

  public size(): number {
    try {
      const storage = globalThis.localStorage;
      if (!storage) return 0;
      let total = 0;
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (!k || !k.startsWith(PREFIX)) continue;
        const value = storage.getItem(k) ?? '';
        total += k.length + value.length;
      }
      return total;
    } catch {
      return 0;
    }
  }
}
/**
 * PersistenceService — facade over a swappable backend.
 *
 * Buckets are typed views over a namespace. The service is unaware
 * of specific data shapes; consumers wrap their own typed accessors.
 *
 * Designed so the local backend can be replaced with a cloud-sync
 * adapter without touching any consumer.
 */

import { asEventName } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import { LocalStoragePersistence } from './local-storage-backend';
import { asPersistenceNamespace } from './types';
import type {
  PersistenceBackend,
  PersistenceBucket,
  PersistenceError,
  PersistenceEventMap,
  PersistenceListener,
  PersistenceNamespace,
  PersistenceResult,
  PersistenceService,
  PersistenceServiceOptions,
} from './types';

export class PersistenceBucketImpl<T> implements PersistenceBucket<T> {
  public readonly namespace: PersistenceNamespace;
  private readonly service: PersistenceServiceImpl;
  private readonly listeners = new Set<PersistenceListener<T>>();

  public constructor(service: PersistenceServiceImpl, namespace: PersistenceNamespace) {
    this.service = service;
    this.namespace = namespace;
  }

  public get(key: string): T | undefined {
    return this.service.bucketGet<T>(this.namespace, key);
  }

  public set(key: string, value: T): PersistenceResult<void> {
    return this.service.bucketSet(this.namespace, key, value);
  }

  public remove(key: string): PersistenceResult<void> {
    return this.service.bucketRemove(this.namespace, key);
  }

  public clear(): PersistenceResult<void> {
    return this.service.bucketClear(this.namespace);
  }

  public keys(): ReadonlyArray<string> {
    return this.service.bucketKeys(this.namespace);
  }

  public subscribe(listener: PersistenceListener<T>): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Internal: notify listeners on writes. */
  public notify(key: string, value: T | undefined): void {
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(key, value);
      } catch {
        /* swallow */
      }
    }
  }
}

export class PersistenceServiceImpl implements PersistenceService {
  private readonly bus: EventBus<PersistenceEventMap>;
  private readonly logger: Logger;
  private readonly backend: PersistenceBackend;
  private readonly buckets = new Map<PersistenceNamespace, PersistenceBucketImpl<unknown>>();

  public constructor(options: PersistenceServiceOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.backend = options.backend ?? new LocalStoragePersistence();
    this.logger.debug(`Persistence service installed (backend=${this.backend.id}).`);
  }

  public bucket<T>(namespace: PersistenceNamespace): PersistenceBucket<T> {
    let existing = this.buckets.get(namespace);
    if (!existing) {
      existing = new PersistenceBucketImpl<unknown>(this, namespace);
      this.buckets.set(namespace, existing);
    }
    return existing as unknown as PersistenceBucket<T>;
  }

  public rawGet(namespace: PersistenceNamespace, key: string): string | null {
    return this.backend.read(namespace, key);
  }

  public rawSet(
    namespace: PersistenceNamespace,
    key: string,
    value: string,
  ): PersistenceResult<void> {
    const result = this.backend.write(namespace, key, value);
    if (result.ok) {
      this.bus.publish(asEventName('persistence:written'), namespace, key);
      this.bucketNotify(namespace, key, value);
    } else {
      this.logFailure(result.error);
    }
    return result;
  }

  public rawRemove(namespace: PersistenceNamespace, key: string): PersistenceResult<void> {
    const result = this.backend.remove(namespace, key);
    if (result.ok) {
      this.bus.publish(asEventName('persistence:removed'), namespace, key);
      this.bucketNotify(namespace, key, undefined);
    } else {
      this.logFailure(result.error);
    }
    return result;
  }

  public size(): number {
    return this.backend.size();
  }

  public async flush(): Promise<void> {
    this.bus.publish(asEventName('persistence:flushed'));
  }

  // --------------------------------------------------------------------------
  // Bucket internals (used by PersistenceBucketImpl)
  // --------------------------------------------------------------------------

  public bucketGet<T>(namespace: PersistenceNamespace, key: string): T | undefined {
    const raw = this.backend.read(namespace, key);
    if (raw === null) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch (error) {
      this.logger.warning(
        `Persistence deserialise failed for ${namespace}/${key}: ${String(error)}`,
      );
      return undefined;
    }
  }

  public bucketSet<T>(
    namespace: PersistenceNamespace,
    key: string,
    value: T,
  ): PersistenceResult<void> {
    let serialised: string;
    try {
      serialised = JSON.stringify(value);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const err: PersistenceError = { kind: 'serialise', reason };
      this.logFailure(err);
      return { ok: false, error: err };
    }
    return this.rawSet(namespace, key, serialised);
  }

  public bucketRemove(namespace: PersistenceNamespace, key: string): PersistenceResult<void> {
    return this.rawRemove(namespace, key);
  }

  public bucketClear(namespace: PersistenceNamespace): PersistenceResult<void> {
    const keys = this.backend.keys(namespace);
    let lastResult: PersistenceResult<void> = { ok: true, value: undefined };
    for (const key of keys) {
      const result = this.backend.remove(namespace, key);
      if (!result.ok) lastResult = result;
      else {
        this.bus.publish(asEventName('persistence:removed'), namespace, key);
        this.bucketNotify(namespace, key, undefined);
      }
    }
    this.bus.publish(asEventName('persistence:cleared'), namespace);
    return lastResult;
  }

  public bucketKeys(namespace: PersistenceNamespace): ReadonlyArray<string> {
    return this.backend.keys(namespace);
  }

  private bucketNotify(
    namespace: PersistenceNamespace,
    key: string,
    value: unknown,
  ): void {
    const bucket = this.buckets.get(namespace);
    if (!bucket) return;
    bucket.notify(key, value);
  }

  private logFailure(error: PersistenceError): void {
    this.logger.warning(`Persistence error: ${JSON.stringify(error)}`);
  }
}

export function createPersistenceService(
  options: PersistenceServiceOptions,
): PersistenceServiceImpl {
  return new PersistenceServiceImpl(options);
}

export { asPersistenceNamespace };
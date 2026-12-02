/**
 * Resource cache — keyed, size-bounded reference-counted cache.
 *
 * The engine uses this for textures, geometry, and shader programs.
 * Resources are evicted in LRU order once the cache exceeds its
 * budget, but only when their reference count reaches zero — so an
 * in-use resource is never evicted mid-frame.
 *
 * Future phases will add async-load support and a worker-backed
 * backing store for streaming assets.
 */

export interface Cacheable {
  readonly key: string;
  /** Bytes consumed in the cache. */
  readonly size: number;
  /** Release GPU/CPU resources. */
  dispose(): void;
}

export interface ResourceCacheOptions {
  /** Maximum total bytes the cache may hold. */
  readonly maxBytes: number;
  /** Optional clock for last-touch tracking. Defaults to performance.now. */
  readonly now?: () => number;
}

export class ResourceCache<T extends Cacheable> {
  private readonly entries = new Map<string, { readonly resource: T; refs: number; lastTouch: number }>();
  private readonly maxBytes: number;
  private readonly now: () => number;
  private currentBytes = 0;
  private readonly disposalListeners = new Set<(resource: T) => void>();

  public constructor(options: ResourceCacheOptions) {
    this.maxBytes = options.maxBytes;
    this.now = options.now ?? (() => performance.now());
  }

  public onDispose(listener: (resource: T) => void): () => void {
    this.disposalListeners.add(listener);
    return () => {
      this.disposalListeners.delete(listener);
    };
  }

  public has(key: string): boolean {
    return this.entries.has(key);
  }

  public get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    entry.lastTouch = this.now();
    return entry.resource;
  }

  /**
   * Insert a resource if absent. Returns the cached resource and
   * `true` if newly inserted, otherwise `false` and the existing
   * entry. Reference count is bumped on both paths.
   */
  public acquire(resource: T): { resource: T; inserted: boolean } {
    const existing = this.entries.get(resource.key);
    if (existing) {
      existing.refs += 1;
      existing.lastTouch = this.now();
      return { resource: existing.resource, inserted: false };
    }
    const entry = {
      resource,
      refs: 1,
      lastTouch: this.now(),
    };
    this.entries.set(resource.key, entry);
    this.currentBytes += resource.size;
    this.evictIfOverBudget();
    return { resource, inserted: true };
  }

  /** Decrement reference count. Disposes when it reaches zero AND
   *  the cache needs the room. */
  public release(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    entry.refs = Math.max(0, entry.refs - 1);
    if (entry.refs === 0) {
      // Don't dispose yet — wait for eviction. But stop counting
      // toward the cache budget.
      this.currentBytes = Math.max(0, this.currentBytes - entry.resource.size);
      this.evictIfOverBudget();
    }
  }

  public stats(): { entries: number; bytes: number; maxBytes: number } {
    return { entries: this.entries.size, bytes: this.currentBytes, maxBytes: this.maxBytes };
  }

  public clear(): void {
    for (const { resource } of this.entries.values()) {
      this.disposeResource(resource);
    }
    this.entries.clear();
    this.currentBytes = 0;
  }

  private evictIfOverBudget(): void {
    if (this.currentBytes <= this.maxBytes) return;
    // Sort entries by lastTouch ascending, evict zero-ref first.
    const candidates = Array.from(this.entries.values())
      .filter((entry) => entry.refs === 0)
      .sort((a, b) => a.lastTouch - b.lastTouch);
    for (const entry of candidates) {
      if (this.currentBytes <= this.maxBytes) break;
      this.entries.delete(entry.resource.key);
      this.disposeResource(entry.resource);
    }
  }

  private disposeResource(resource: T): void {
    try {
      resource.dispose();
    } catch {
      /* swallow — disposal must never throw. */
    }
    for (const listener of Array.from(this.disposalListeners)) {
      try {
        listener(resource);
      } catch {
        /* swallow */
      }
    }
  }
}
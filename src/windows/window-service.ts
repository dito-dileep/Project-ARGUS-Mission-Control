/**
 * WindowManager — generic logical window manager.
 *
 * One service instance is owned by the `WindowPlugin` and made
 * available to the React tree via the `useWindows` hook. The
 * service:
 *
 * - maintains a deterministic stack of `WindowRecord`s
 * - assigns and increments z-index on focus
 * - normalises bounds (clamps to viewport edges and constraints)
 * - publishes every mutation on the bus for dock, command palette
 *   and status frameworks to react
 * - never throws across its public boundary
 */

import { asEventName } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import type { Store } from '../core/state/store';
import { Store as StoreCtor } from '../core/state/store';
import { asWindowId } from './types';
import type {
  WindowBounds,
  WindowBoundsConstraints,
  WindowBoundsPatch,
  WindowChangeListener,
  WindowDescriptor,
  WindowEventMap,
  WindowFilter,
  WindowId,
  WindowListener,
  WindowOpenOptions,
  WindowOperationResult,
  WindowRecord,
  WindowService,
  WindowServiceOptions,
  WindowState,
  WindowError,
} from './types';

const DEFAULT_CONSTRAINTS: Required<WindowBoundsConstraints> = {
  minWidth: 220,
  minHeight: 140,
  maxWidth: 4096,
  maxHeight: 4096,
};

export class WindowServiceImpl implements WindowService {
  private readonly bus: EventBus<WindowEventMap>;
  private readonly logger: Logger;
  private readonly constraints: Required<WindowBoundsConstraints>;
  private readonly zBase: number;
  private readonly windows = new Map<WindowId, WindowRecord>();
  private readonly stackListeners = new Set<WindowListener>();
  private readonly perWindowListeners = new Map<WindowId, Set<WindowChangeListener>>();
  private zCounter: number;
  private focusedId: WindowId | undefined;
  private readonly store: Store<ReadonlyArray<WindowRecord>>;

  public constructor(options: WindowServiceOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.constraints = {
      ...DEFAULT_CONSTRAINTS,
      ...(options.defaultConstraints ?? {}),
    };
    this.zBase = options.zBase ?? 100;
    this.zCounter = this.zBase;
    this.store = new StoreCtor<ReadonlyArray<WindowRecord>>([]);
    if (options.initialFocused) {
      this.focusedId = options.initialFocused;
    }
  }

  // --------------------------------------------------------------------------
  // Public API
  // --------------------------------------------------------------------------

  public open(options: WindowOpenOptions): WindowOperationResult {
    if (!options.id) {
      return { ok: false, error: { kind: 'invalid-bounds', id: asWindowId('') } };
    }
    if (this.windows.has(options.id)) {
      return { ok: false, error: { kind: 'already-open', id: options.id } };
    }
    const now = Date.now();
    const bounds = this.clampBounds(options.bounds);
    let record: WindowRecord = {
      ...options,
      bounds,
      state: options.initialState ?? 'normal',
      zIndex: ++this.zCounter,
      visible: true,
      focused: !!options.focused,
      createdAt: now,
      updatedAt: now,
    };

    this.windows.set(record.id, record);
    if (record.focused) {
      this.focusedId = record.id;
      // Raise z-index above existing focused window
      record = { ...record, zIndex: ++this.zCounter };
      this.windows.set(record.id, record);
    }

    this.publishStack();
    this.bus.publish(asEventName('window:opened'), record);
    this.logger.debug(`Window opened: ${record.id} (${record.title}).`);
    return { ok: true, record };
  }

  public close(id: WindowId): WindowOperationResult {
    const record = this.windows.get(id);
    if (!record) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    if (record.state === 'closed') {
      return { ok: true, record };
    }
    const updated: WindowRecord = { ...record, state: 'closed', updatedAt: Date.now() };
    this.windows.set(id, updated);
    if (this.focusedId === id) {
      this.focusedId = undefined;
    }
    this.publishStack();
    this.bus.publish(asEventName('window:closed'), id, record);
    this.logger.debug(`Window closed: ${id}.`);
    this.notifyWatchers(updated, record);
    return { ok: true, record: updated };
  }

  public focus(id: WindowId): WindowOperationResult {
    const record = this.windows.get(id);
    if (!record) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    if (record.state === 'closed') {
      return { ok: false, error: { kind: 'wrong-state', id, actual: record.state } };
    }
    const previous = this.focusedId ? this.windows.get(this.focusedId) : undefined;
    const now = Date.now();
    const restored: WindowRecord = {
      ...record,
      state: record.state === 'minimized' ? 'normal' : record.state,
      visible: true,
      focused: true,
      zIndex: ++this.zCounter,
      updatedAt: now,
    };
    this.windows.set(id, restored);
    if (previous && previous.id !== id) {
      const prevUpdated: WindowRecord = { ...previous, focused: false, updatedAt: now };
      this.windows.set(previous.id, prevUpdated);
    }
    this.focusedId = id;
    this.publishStack();
    this.bus.publish(asEventName('window:focused'), restored, previous);
    this.notifyWatchers(restored, record);
    return { ok: true, record: restored };
  }

  public minimize(id: WindowId): WindowOperationResult {
    return this.transitionState(id, 'minimized');
  }

  public maximize(id: WindowId): WindowOperationResult {
    return this.transitionState(id, 'maximized');
  }

  public restore(id: WindowId): WindowOperationResult {
    const record = this.windows.get(id);
    if (!record) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    if (record.state === 'closed') {
      return { ok: false, error: { kind: 'wrong-state', id, actual: record.state } };
    }
    if (record.state === 'normal') {
      return { ok: true, record };
    }
    const updated: WindowRecord = { ...record, state: 'normal', visible: true, updatedAt: Date.now() };
    this.windows.set(id, updated);
    this.publishStack();
    this.bus.publish(asEventName('window:restored'), updated);
    this.notifyWatchers(updated, record);
    return { ok: true, record: updated };
  }

  public setVisible(id: WindowId, visible: boolean): WindowOperationResult {
    const record = this.windows.get(id);
    if (!record) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    if (record.visible === visible) {
      return { ok: true, record };
    }
    const updated: WindowRecord = { ...record, visible, updatedAt: Date.now() };
    this.windows.set(id, updated);
    this.publishStack();
    this.bus.publish(asEventName('window:visibility-changed'), updated);
    this.notifyWatchers(updated, record);
    return { ok: true, record: updated };
  }

  public setBounds(id: WindowId, patch: WindowBoundsPatch): WindowOperationResult {
    const record = this.windows.get(id);
    if (!record) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    const next: WindowBounds = this.clampBounds({
      x: patch.x ?? record.bounds.x,
      y: patch.y ?? record.bounds.y,
      width: patch.width ?? record.bounds.width,
      height: patch.height ?? record.bounds.height,
    });
    if (this.boundsEqual(next, record.bounds)) {
      return { ok: true, record };
    }
    const updated: WindowRecord = { ...record, bounds: next, updatedAt: Date.now() };
    this.windows.set(id, updated);
    this.publishStack();
    this.bus.publish(asEventName('window:bounds-changed'), updated, record);
    this.notifyWatchers(updated, record);
    return { ok: true, record: updated };
  }

  public setDescriptor(id: WindowId, patch: Partial<WindowDescriptor>): WindowOperationResult {
    const record = this.windows.get(id);
    if (!record) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    const updated: WindowRecord = {
      ...record,
      ...patch,
      id: record.id,
      owner: record.owner,
      bounds: record.bounds,
      createdAt: record.createdAt,
      updatedAt: Date.now(),
    };
    this.windows.set(id, updated);
    this.publishStack();
    this.bus.publish(asEventName('window:descriptor-changed'), updated);
    this.notifyWatchers(updated, record);
    return { ok: true, record: updated };
  }

  public list(): ReadonlyArray<WindowRecord> {
    return Array.from(this.windows.values()).sort((a, b) => a.zIndex - b.zIndex);
  }

  public get(id: WindowId): WindowRecord | undefined {
    return this.windows.get(id);
  }

  public query(filter: WindowFilter): ReadonlyArray<WindowRecord> {
    return this.list().filter((record) => {
      if (filter.owner !== undefined && record.owner !== filter.owner) return false;
      if (filter.state !== undefined && record.state !== filter.state) return false;
      if (filter.visible !== undefined && record.visible !== filter.visible) return false;
      return true;
    });
  }

  public getFocused(): WindowRecord | undefined {
    return this.focusedId ? this.windows.get(this.focusedId) : undefined;
  }

  public closeByOwner(owner: WindowRecord['owner']): number {
    let count = 0;
    for (const id of Array.from(this.windows.keys())) {
      const record = this.windows.get(id);
      if (record && record.owner === owner) {
        const result = this.close(id);
        if (result.ok) count += 1;
      }
    }
    return count;
  }

  public subscribe(listener: WindowListener): () => void {
    this.stackListeners.add(listener);
    return () => {
      this.stackListeners.delete(listener);
    };
  }

  public watch(id: WindowId, listener: WindowChangeListener): () => void {
    let set = this.perWindowListeners.get(id);
    if (!set) {
      set = new Set();
      this.perWindowListeners.set(id, set);
    }
    set.add(listener);
    return () => {
      const s = this.perWindowListeners.get(id);
      if (!s) return;
      s.delete(listener);
      if (s.size === 0) this.perWindowListeners.delete(id);
    };
  }

  /**
   * Return the reactive store powering the window manager's snapshot.
   * Used by React adapters to subscribe via `useStore`.
   */
  public getStore(): Store<ReadonlyArray<WindowRecord>> {
    return this.store;
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private transitionState(id: WindowId, target: WindowState): WindowOperationResult {
    const record = this.windows.get(id);
    if (!record) {
      return { ok: false, error: { kind: 'not-found', id } };
    }
    if (record.state === 'closed') {
      return { ok: false, error: { kind: 'wrong-state', id, actual: record.state } };
    }
    if (record.state === target) {
      return { ok: true, record };
    }
    const updated: WindowRecord = { ...record, state: target, visible: target !== 'minimized', updatedAt: Date.now() };
    this.windows.set(id, updated);
    this.publishStack();
    const eventName =
      target === 'minimized'
        ? 'window:minimized'
        : target === 'maximized'
          ? 'window:maximized'
          : 'window:restored';
    this.bus.publish(asEventName(eventName), updated);
    this.notifyWatchers(updated, record);
    return { ok: true, record: updated };
  }

  private publishStack(): void {
    const snapshot = this.list();
    this.store.set(snapshot);
    this.bus.publish(asEventName('window:stack-changed'), snapshot);
    for (const listener of Array.from(this.stackListeners)) {
      try {
        listener(snapshot);
      } catch {
        /* swallow listener errors */
      }
    }
  }

  private notifyWatchers(updated: WindowRecord, previous: WindowRecord): void {
    const set = this.perWindowListeners.get(updated.id);
    if (!set) return;
    for (const listener of Array.from(set)) {
      try {
        listener(updated, previous);
      } catch {
        /* swallow */
      }
    }
  }

  private clampBounds(bounds: WindowBounds): WindowBounds {
    const width = Math.max(
      this.constraints.minWidth,
      Math.min(this.constraints.maxWidth, bounds.width),
    );
    const height = Math.max(
      this.constraints.minHeight,
      Math.min(this.constraints.maxHeight, bounds.height),
    );
    return { x: Math.max(0, bounds.x), y: Math.max(0, bounds.y), width, height };
  }

  private boundsEqual(a: WindowBounds, b: WindowBounds): boolean {
    return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
  }
}

export function createWindowService(options: WindowServiceOptions): WindowServiceImpl {
  return new WindowServiceImpl(options);
}

/**
 * Build a default `WindowError` for a missing window.
 */
export function windowNotFound(id: WindowId): WindowError {
  return { kind: 'not-found', id };
}
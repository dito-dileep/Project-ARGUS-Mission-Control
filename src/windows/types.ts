/**
 * Window manager subsystem — public types.
 *
 * The window manager is a *logical* layer: it tracks windows by id,
 * maintains their bounds, state, focus, and z-order, and publishes
 * lifecycle events on the bus. It does not render anything itself;
 * the React `WindowRenderer` is the only consumer that draws chrome.
 *
 * Windows are owned by `Owner` ids — usually a `PluginId`. The owner
 * lifecycle is independent from the window lifecycle: an owner may
 * register many windows, and closing the owner closes them all.
 */

import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import type { PluginId } from '../core/ids';

/** Stable identifier for a window. */
export type WindowId = string & { readonly __brand: 'WindowId' };

/** Cast a plain string into a `WindowId`. */
export function asWindowId(value: string): WindowId {
  return value as WindowId;
}

/**
 * Window state machine.
 *
 *   normal ──► minimized ──► normal
 *      │           │
 *      │           └────► closed (terminal)
 *      └──► maximized ──► normal
 *                │
 *                └──► closed (terminal)
 */
export type WindowState = 'normal' | 'minimized' | 'maximized' | 'closed';

/** Bounds in pixels, relative to the workspace viewport. */
export interface WindowBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Minimum and maximum allowed bounds — used by drag and resize
 * handlers to clamp values. Optional: window manager falls back
 * to its built-in defaults when omitted.
 */
export interface WindowBoundsConstraints {
  readonly minWidth?: number;
  readonly minHeight?: number;
  readonly maxWidth?: number;
  readonly maxHeight?: number;
}

/** Optional metadata used by UI chrome (icon, caption, badge). */
export interface WindowDescriptor {
  readonly id: WindowId;
  readonly owner: PluginId | 'argus.shell';
  readonly title: string;
  readonly icon?: string;
  readonly caption?: string;
  readonly resizable?: boolean;
  readonly maximizable?: boolean;
  readonly minimizable?: boolean;
  readonly closeable?: boolean;
  readonly constraints?: WindowBoundsConstraints;
}

/** Runtime state of a window. */
export interface WindowRecord extends WindowDescriptor {
  readonly bounds: WindowBounds;
  readonly state: WindowState;
  readonly zIndex: number;
  readonly visible: boolean;
  readonly focused: boolean;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/**
 * Caller-supplied initial geometry. Bounds are required; the rest
 * has sensible defaults.
 */
export interface WindowOpenOptions extends WindowDescriptor {
  readonly bounds: WindowBounds;
  readonly initialState?: WindowState;
  readonly focused?: boolean;
}

/** Operation result for `close`, `focus`, etc. */
export type WindowOperationResult =
  | { readonly ok: true; readonly record: WindowRecord }
  | { readonly ok: false; readonly error: WindowError };

/** Categorised failure modes. */
export type WindowError =
  | { readonly kind: 'not-found'; readonly id: WindowId }
  | { readonly kind: 'already-open'; readonly id: WindowId }
  | { readonly kind: 'invalid-bounds'; readonly id: WindowId }
  | { readonly kind: 'wrong-state'; readonly id: WindowId; readonly actual: WindowState };

/** Filter used to query windows. */
export interface WindowFilter {
  readonly owner?: PluginId | 'argus.shell';
  readonly state?: WindowState;
  readonly visible?: boolean;
}

/** Mutation passed to `setBounds` (only changed fields are applied). */
export interface WindowBoundsPatch {
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
}

/** Listener invoked whenever the window stack mutates. */
export type WindowListener = (records: ReadonlyArray<WindowRecord>) => void;

/** Per-window listener — invoked when a single window changes. */
export type WindowChangeListener = (record: WindowRecord, previous: WindowRecord) => void;

/**
 * Public surface of the window manager service. Plugins obtain it
 * via the service registry.
 */
export interface WindowService {
  /** Open a new window. Returns the created record or an error. */
  open(options: WindowOpenOptions): WindowOperationResult;
  /** Close a window by id. Idempotent — returns the current record. */
  close(id: WindowId): WindowOperationResult;
  /** Focus a window. Raises z-index, restores if minimized. */
  focus(id: WindowId): WindowOperationResult;
  /** Toggle / set minimized state. */
  minimize(id: WindowId): WindowOperationResult;
  /** Toggle / set maximized state. */
  maximize(id: WindowId): WindowOperationResult;
  /** Restore from maximized or minimized to normal. */
  restore(id: WindowId): WindowOperationResult;
  /** Set visibility without changing state. */
  setVisible(id: WindowId, visible: boolean): WindowOperationResult;
  /** Patch bounds — drag, resize. */
  setBounds(id: WindowId, patch: WindowBoundsPatch): WindowOperationResult;
  /** Update title/icon/caption. */
  setDescriptor(id: WindowId, patch: Partial<WindowDescriptor>): WindowOperationResult;
  /** Return a snapshot of all windows sorted by z-index. */
  list(): ReadonlyArray<WindowRecord>;
  /** Get a single window by id. */
  get(id: WindowId): WindowRecord | undefined;
  /** Filter windows. */
  query(filter: WindowFilter): ReadonlyArray<WindowRecord>;
  /** Return the currently focused window. */
  getFocused(): WindowRecord | undefined;
  /** Close every window owned by `owner`. */
  closeByOwner(owner: PluginId | 'argus.shell'): number;
  /** Subscribe to stack-wide mutations. */
  subscribe(listener: WindowListener): () => void;
  /** Subscribe to a single window. */
  watch(id: WindowId, listener: WindowChangeListener): () => void;
  /** Return the underlying reactive store. */
  getStore(): import('../core/state/store').Store<ReadonlyArray<WindowRecord>>;
}

/** Construction options. */
export interface WindowServiceOptions {
  readonly bus: EventBus<WindowEventMap>;
  readonly logger: Logger;
  /** Bounds-constraints fallback. */
  readonly defaultConstraints?: WindowBoundsConstraints;
  /** Z-index base — windows start at `base + 1`. Defaults to 100. */
  readonly zBase?: number;
  /** Initial focused window (defaults to none). */
  readonly initialFocused?: WindowId;
}

/**
 * Map of window-lifecycle events emitted on the bus.
 */
export interface WindowEventMap extends Record<string, unknown[]> {
  'window:opened': [WindowRecord];
  'window:closed': [WindowId, WindowRecord | undefined];
  'window:focused': [WindowRecord, WindowRecord | undefined];
  'window:minimized': [WindowRecord];
  'window:maximized': [WindowRecord];
  'window:restored': [WindowRecord];
  'window:visibility-changed': [WindowRecord];
  'window:bounds-changed': [WindowRecord, WindowRecord];
  'window:descriptor-changed': [WindowRecord];
  'window:stack-changed': [ReadonlyArray<WindowRecord>];
}
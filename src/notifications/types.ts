/**
 * Notification subsystem — public types.
 *
 * Notifications are non-blocking, ephemeral status messages shown in a
 * dedicated overlay. They integrate with the Logger (notifications
 * forward to logs) and the EventBus (so overlays, audit trails, and
 * future plugins can subscribe).
 *
 * Direct creation of notifications is reserved for the
 * `NotificationService` — no component calls `new Notification()`
 * directly. Consumers obtain the service from the core engine and
 * call `notify()`, `progress()`, etc.
 */

import type { EventName } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';

/** Severity / category of a notification. */
export type NotificationKind =
  | 'info'
  | 'success'
  | 'warning'
  | 'error'
  | 'progress';

/** Lifecycle phase of a notification instance. */
export type NotificationPhase =
  | 'queued'
  | 'shown'
  | 'dismissed'
  | 'expired'
  | 'failed';

/**
 * Stable identifier for a notification. Assigned by the service when
 * the notification is published; consumers use it to dismiss or
 * update progress.
 */
export type NotificationId = string & { readonly __brand: 'NotificationId' };

/** Cast a plain string into a `NotificationId`. */
export function asNotificationId(value: string): NotificationId {
  return value as NotificationId;
}

/** Action attached to a notification (e.g. "Retry", "View Log"). */
export interface NotificationAction {
  readonly id: string;
  readonly label: string;
  /** When set, the action becomes a navigation hint instead of a callback. */
  readonly commandId?: string;
}

/** Single notification payload. */
export interface Notification {
  readonly id: NotificationId;
  readonly kind: NotificationKind;
  readonly title: string;
  readonly message?: string;
  readonly source: string;
  readonly timestamp: number;
  /** Auto-dismiss timeout (ms). `0` keeps the notification visible until dismissed. */
  readonly timeoutMs: number;
  readonly actions?: ReadonlyArray<NotificationAction>;
  /** For progress notifications: 0..1. For other kinds: ignored. */
  readonly progress?: number;
  readonly phase: NotificationPhase;
  /** Arbitrary structured context. */
  readonly context?: Readonly<Record<string, unknown>>;
}

/** Filter used to query the notification log. */
export interface NotificationFilter {
  readonly kinds?: ReadonlyArray<NotificationKind>;
  readonly sources?: ReadonlyArray<string>;
  readonly since?: number;
  readonly limit?: number;
}

/** Result of a `notify()` call. */
export type NotifyResult =
  | { readonly ok: true; readonly id: NotificationId }
  | { readonly ok: false; readonly error: string };

/** Listener invoked whenever a notification is published, updated, or dismissed. */
export type NotificationListener = (notification: Notification) => void;

/** Optional callbacks wired to a notification's actions. */
export type NotificationActionHandler = (
  notification: Notification,
  actionId: string,
) => void;

/**
 * Public surface of the notification subsystem, available to consumers
 * (status bar, dock, command palette, future plugins).
 */
export interface NotificationService {
  /** Send an `info` notification. */
  info(title: string, message?: string, options?: NotifyOptions): NotifyResult;
  /** Send a `success` notification. */
  success(title: string, message?: string, options?: NotifyOptions): NotifyResult;
  /** Send a `warning` notification. */
  warning(title: string, message?: string, options?: NotifyOptions): NotifyResult;
  /** Send an `error` notification. */
  error(title: string, message?: string, options?: NotifyOptions): NotifyResult;
  /** Start or update a `progress` notification. Returns the id. */
  progress(title: string, progress: number, options?: NotifyOptions): NotifyResult;
  /** Publish a notification of arbitrary kind. */
  notify(
    kind: NotificationKind,
    title: string,
    message?: string,
    options?: NotifyOptions,
  ): NotifyResult;
  /** Dismiss a notification by id. Idempotent. */
  dismiss(id: NotificationId): void;
  /** Clear every active notification. */
  clearAll(): void;
  /** Return a snapshot of active notifications (sorted oldest-first). */
  listActive(): ReadonlyArray<Notification>;
  /** Return the recent history (capped). */
  history(filter?: NotificationFilter): ReadonlyArray<Notification>;
  /** Subscribe to lifecycle events. Returns an unsubscribe handle. */
  subscribe(listener: NotificationListener): () => void;
}

/** Options accepted by every `notify*` helper. */
export interface NotifyOptions {
  readonly message?: string;
  readonly source?: string;
  readonly timeoutMs?: number;
  readonly actions?: ReadonlyArray<NotificationAction>;
  readonly context?: Readonly<Record<string, unknown>>;
}

/** Dependencies the notification service requires. */
export interface NotificationServiceOptions {
  readonly bus: EventBus<NotificationEventMap>;
  readonly logger: Logger;
  /** Source tag for notifications without an explicit `source` option. */
  readonly defaultSource?: string;
  /** Maximum history entries kept in memory. Defaults to 200. */
  readonly historyCapacity?: number;
}

/**
 * Map of notification events emitted on the bus. Plugins may subscribe
 * to mirror notifications into their own UI without coupling to the
 * service implementation.
 */
export interface NotificationEventMap extends Record<string, unknown[]> {
  'notification:shown': [Notification];
  'notification:dismissed': [NotificationId, NotificationPhase];
  'notification:updated': [Notification];
  'notification:cleared': [];
}

export type NotificationBus = Pick<EventBus<NotificationEventMap>, 'publish' | 'subscribe'>;

/** Helper type: subscribe to a notification event with a typed listener. */
export type NotificationEventName = EventName;
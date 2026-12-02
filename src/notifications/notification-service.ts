/**
 * NotificationService — central notification dispatcher.
 *
 * One service instance is owned by the `NotificationPlugin` and made
 * available to the React tree via the `useNotifications` hook. The
 * service:
 *
 * - assigns unique ids to every notification
 * - forwards every notification to the Logger
 * - publishes lifecycle events on the bus
 * - keeps a bounded history for the future audit panel
 * - never throws across its public boundary
 */

import { asEventName } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import type { LogLevel } from '../core/logger';
import { asNotificationId } from './types';
import type {
  Notification,
  NotificationEventMap,
  NotificationId,
  NotificationKind,
  NotificationListener,
  NotificationPhase,
  NotificationService,
  NotificationServiceOptions,
  NotifyOptions,
  NotifyResult,
  NotificationFilter,
} from './types';

let __notifCounter = 0;
function nextNotificationId(): NotificationId {
  __notifCounter += 1;
  return asNotificationId(
    `notif-${Date.now().toString(36)}-${__notifCounter.toString(36)}`,
  );
}

const DEFAULT_TIMEOUT_BY_KIND: Readonly<Record<NotificationKind, number>> = {
  info: 4000,
  success: 3500,
  warning: 6000,
  error: 8000,
  progress: 0,
};

/**
 * Map a notification kind to the matching logger level. Internal.
 */
function loggerLevelFor(kind: NotificationKind): LogLevel {
  switch (kind) {
    case 'info':
      return 'info';
    case 'success':
      return 'success';
    case 'warning':
      return 'warning';
    case 'error':
      return 'error';
    case 'progress':
      return 'debug';
  }
}

export class NotificationServiceImpl implements NotificationService {
  private readonly bus: EventBus<NotificationEventMap>;
  private readonly logger: Logger;
  private readonly defaultSource: string;
  private readonly historyCapacity: number;
  private readonly active = new Map<NotificationId, Notification>();
  private readonly archive: Notification[] = [];
  private readonly listeners = new Set<NotificationListener>();
  private readonly timers = new Map<NotificationId, ReturnType<typeof setTimeout>>();

  public constructor(options: NotificationServiceOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.defaultSource = options.defaultSource ?? 'argus';
    this.historyCapacity = options.historyCapacity ?? 200;
  }

  // --------------------------------------------------------------------------
  // Public helpers
  // --------------------------------------------------------------------------

  public info(title: string, message?: string, options?: NotifyOptions): NotifyResult {
    return this.notify('info', title, message, options);
  }

  public success(title: string, message?: string, options?: NotifyOptions): NotifyResult {
    return this.notify('success', title, message, options);
  }

  public warning(title: string, message?: string, options?: NotifyOptions): NotifyResult {
    return this.notify('warning', title, message, options);
  }

  public error(title: string, message?: string, options?: NotifyOptions): NotifyResult {
    return this.notify('error', title, message, options);
  }

  public progress(title: string, progress: number, options?: NotifyOptions): NotifyResult {
    const clamped = Math.max(0, Math.min(1, progress));
    return this.notify('progress', title, options?.message, {
      ...options,
      context: { ...options?.context, progress: clamped },
      timeoutMs: options?.timeoutMs ?? 0,
    });
  }

  public notify(
    kind: NotificationKind,
    title: string,
    message?: string,
    options?: NotifyOptions,
  ): NotifyResult {
    if (!title || title.trim().length === 0) {
      const error = 'Notification title is required.';
      this.logger.warning(error);
      return { ok: false, error };
    }

    const id = nextNotificationId();
    const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_BY_KIND[kind];
    const source = options?.source ?? this.defaultSource;

    const notification: Notification = {
      id,
      kind,
      title: title.trim(),
      ...(message !== undefined && message.length > 0 ? { message } : {}),
      source,
      timestamp: Date.now(),
      timeoutMs,
      phase: 'shown',
      ...(options?.actions ? { actions: options.actions } : {}),
      ...(options?.context ? { context: options.context } : {}),
      ...(kind === 'progress'
        ? {
            progress: this.normaliseProgress(options?.context?.progress) ?? 0,
          }
        : {}),
    };

    this.active.set(id, notification);
    this.archive.unshift(notification);
    this.trimHistory();

    this.bus.publish(asEventName('notification:shown'), notification);
    this.forwardToLogger(notification);

    if (timeoutMs > 0) {
      this.scheduleExpiry(id, timeoutMs);
    }

    this.notifyListeners(notification);
    return { ok: true, id };
  }

  public dismiss(id: NotificationId): void {
    const notification = this.active.get(id);
    if (!notification) return;
    this.cancelTimer(id);
    const nextPhase: NotificationPhase = 'dismissed';
    const updated: Notification = { ...notification, phase: nextPhase };
    this.active.delete(id);
    this.bus.publish(asEventName('notification:dismissed'), id, nextPhase);
    this.notifyListeners(updated);
  }

  public clearAll(): void {
    for (const id of Array.from(this.active.keys())) {
      this.dismiss(id);
    }
    this.bus.publish(asEventName('notification:cleared'));
  }

  public listActive(): ReadonlyArray<Notification> {
    return Array.from(this.active.values()).sort((a, b) => a.timestamp - b.timestamp);
  }

  public history(filter?: NotificationFilter): ReadonlyArray<Notification> {
    let result = this.archive.slice();
    if (filter?.kinds && filter.kinds.length > 0) {
      const kinds = new Set(filter.kinds);
      result = result.filter((n) => kinds.has(n.kind));
    }
    if (filter?.sources && filter.sources.length > 0) {
      const sources = new Set(filter.sources);
      result = result.filter((n) => sources.has(n.source));
    }
    if (filter?.since !== undefined) {
      const since = filter.since;
      result = result.filter((n) => n.timestamp >= since);
    }
    if (filter?.limit && filter.limit > 0) {
      result = result.slice(0, filter.limit);
    }
    return result;
  }

  public subscribe(listener: NotificationListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private scheduleExpiry(id: NotificationId, timeoutMs: number): void {
    this.cancelTimer(id);
    const handle = setTimeout(() => {
      this.expire(id);
    }, timeoutMs);
    this.timers.set(id, handle);
  }

  private cancelTimer(id: NotificationId): void {
    const handle = this.timers.get(id);
    if (handle !== undefined) {
      clearTimeout(handle);
      this.timers.delete(id);
    }
  }

  private expire(id: NotificationId): void {
    const notification = this.active.get(id);
    if (!notification) return;
    const nextPhase: NotificationPhase = 'expired';
    const updated: Notification = { ...notification, phase: nextPhase };
    this.active.delete(id);
    this.timers.delete(id);
    this.bus.publish(asEventName('notification:dismissed'), id, nextPhase);
    this.notifyListeners(updated);
  }

  private trimHistory(): void {
    if (this.archive.length > this.historyCapacity) {
      this.archive.length = this.historyCapacity;
    }
  }

  private notifyListeners(notification: Notification): void {
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(notification);
      } catch {
        /* swallow listener errors */
      }
    }
  }

  private forwardToLogger(notification: Notification): void {
    const level = loggerLevelFor(notification.kind);
    const context: Record<string, unknown> = {
      notificationId: notification.id,
      source: notification.source,
    };
    if (notification.context) {
      for (const [k, v] of Object.entries(notification.context)) {
        context[k] = v;
      }
    }
    const text = notification.message
      ? `${notification.title} — ${notification.message}`
      : notification.title;
    switch (level) {
      case 'debug':
        this.logger.debug(text, context);
        break;
      case 'info':
        this.logger.info(text, context);
        break;
      case 'warning':
        this.logger.warning(text, context);
        break;
      case 'error':
        this.logger.error(text, context);
        break;
      case 'success':
        this.logger.success(text, context);
        break;
    }
  }

  private normaliseProgress(value: unknown): number | undefined {
    if (typeof value !== 'number' || Number.isNaN(value)) return undefined;
    return Math.max(0, Math.min(1, value));
  }
}

/**
 * Construct a notification service with sensible defaults.
 */
export function createNotificationService(
  options: NotificationServiceOptions,
): NotificationServiceImpl {
  return new NotificationServiceImpl(options);
}
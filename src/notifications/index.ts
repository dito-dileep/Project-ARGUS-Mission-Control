/**
 * Public surface of the notification subsystem.
 */

export {
  NotificationServiceImpl,
  createNotificationService,
} from './notification-service';
export {
  notificationPlugin,
  NOTIFICATION_PLUGIN_ID,
  NOTIFICATION_SERVICE_ID,
} from './notification-plugin';
export { NotificationOverlay } from './NotificationOverlay';
export { useNotifications } from './useNotifications';
export type { NotificationOverlayProps } from './NotificationOverlay';
export { asNotificationId } from './types';
export type {
  Notification,
  NotificationKind,
  NotificationPhase,
  NotificationId,
  NotificationAction,
  NotificationFilter,
  NotifyOptions,
  NotifyResult,
  NotificationListener,
  NotificationActionHandler,
  NotificationService,
  NotificationServiceOptions,
  NotificationEventMap,
  NotificationBus,
  NotificationEventName,
} from './types';
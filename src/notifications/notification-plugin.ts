/**
 * NotificationPlugin — installs the notification service into the
 * core engine's service registry so the React tree and any future
 * plugin can reach it through the standard discovery mechanism.
 *
 * The plugin owns the service instance; consumers go through
 * `useNotifications()` rather than constructing one themselves.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import { createNotificationService } from './notification-service';
import type { NotificationService } from './types';

export const NOTIFICATION_PLUGIN_ID = asPluginId('argus.notifications');

/** Well-known service registry key for the notification service. */
export const NOTIFICATION_SERVICE_ID = 'argus.notifications.service';

export const notificationPlugin: Plugin = {
  id: NOTIFICATION_PLUGIN_ID,
  name: 'Notification Service',
  version: '0.1.0',

  start(ctx): void {
    const service = createNotificationService({
      bus: ctx.bus,
      logger: ctx.logger,
      defaultSource: NOTIFICATION_PLUGIN_ID,
    });
    ctx.services.register<NotificationService>(NOTIFICATION_SERVICE_ID, service);
    ctx.logger.info(`Notification service installed (source=${NOTIFICATION_PLUGIN_ID}).`);
  },
};
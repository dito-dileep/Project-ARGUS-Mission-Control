/**
 * React adapter for the notification service.
 *
 * The notification service is held on the core engine's service
 * registry so it survives across HMR boundaries. The hook returns
 * `null` while the service has not been registered yet — renderers
 * should handle that case gracefully.
 */

import { useCore } from '../core/state/hooks';
import type { NotificationService } from './types';
import { NOTIFICATION_SERVICE_ID } from './notification-plugin';

export function useNotifications(): NotificationService | null {
  const core = useCore();
  return core.getServices().get<NotificationService>(NOTIFICATION_SERVICE_ID) ?? null;
}
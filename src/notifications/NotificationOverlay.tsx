/**
 * NotificationOverlay — top-right toast stack.
 *
 * Subscribes to the active notification list and renders each entry
 * as a dismissible card. Progress notifications render a fill bar.
 *
 * The overlay is a pure renderer; it never publishes notifications
 * itself. Producers go through the `NotificationService`.
 */

import { useEffect, useState } from 'react';
import type { Notification } from './types';
import { useNotifications } from './useNotifications';
import styles from './NotificationOverlay.module.css';

export interface NotificationOverlayProps {
  /** Optional cap on visible cards. Defaults to 6. */
  readonly maxVisible?: number;
}

/**
 * Render every active notification as a toast. Designed to be mounted
 * once at the application root, above the dock but below modals.
 */
export function NotificationOverlay({
  maxVisible = 6,
}: NotificationOverlayProps): React.JSX.Element {
  const service = useNotifications();
  const [active, setActive] = useState<ReadonlyArray<Notification>>([]);

  useEffect(() => {
    if (!service) return undefined;
    setActive(service.listActive().slice(-maxVisible));
    const unsubscribe = service.subscribe(() => {
      setActive(service.listActive().slice(-maxVisible));
    });
    return unsubscribe;
  }, [service, maxVisible]);

  if (!service) {
    return <div className={styles.overlay} aria-hidden="true" />;
  }

  return (
    <div className={styles.overlay} aria-live="polite" role="region" aria-label="Notifications">
      {active.map((notification) => (
        <article
          key={notification.id}
          className={styles.notification}
          data-kind={notification.kind}
          data-phase={notification.phase}
        >
          <div className={styles.header}>
            <span className={styles.title}>{notification.title}</span>
            <span className={styles.source}>{notification.source}</span>
            <button
              type="button"
              className={styles.dismiss}
              aria-label="Dismiss notification"
              onClick={() => service.dismiss(notification.id)}
            >
              ×
            </button>
          </div>
          {notification.message && (
            <p className={styles.message}>{notification.message}</p>
          )}
          {notification.kind === 'progress' && notification.progress !== undefined && (
            <div className={styles.progressTrack} aria-label="Progress">
              <div
                className={styles.progressBar}
                style={{ width: `${Math.round(notification.progress * 100)}%` }}
              />
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
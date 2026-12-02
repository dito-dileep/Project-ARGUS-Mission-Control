import { APP_VERSION_LABEL } from '@config/app';
import { StatusDot } from '@components/StatusDot';
import styles from './StatusBar.module.css';

export interface StatusBarProps {
  /** ISO timestamp or formatted string shown on the right. */
  readonly timestamp?: string;
}

/**
 * Bottom status bar — health, time, environment markers.
 * Reserved for telemetry, network status and diagnostics in future versions.
 */
export function StatusBar({
  timestamp,
}: StatusBarProps): React.JSX.Element {
  return (
    <footer className={styles.statusbar} role="contentinfo">
      <div className={styles.left}>
        <StatusDot level="ok" label="Core" />
        <span className={styles.divider} aria-hidden="true" />
        <span className={styles.metric}>UPLINK</span>
        <span className={styles.metricValue}>Idle</span>
        <span className={styles.divider} aria-hidden="true" />
        <StatusDot level="info" label="Telemetry" />
        <span className={styles.metricValue}>Standby</span>
      </div>

      <div className={styles.right}>
        <span className={styles.version}>{APP_VERSION_LABEL}</span>
        {timestamp && (
          <>
            <span className={styles.divider} aria-hidden="true" />
            <span className={styles.timestamp}>{timestamp}</span>
          </>
        )}
      </div>
    </footer>
  );
}
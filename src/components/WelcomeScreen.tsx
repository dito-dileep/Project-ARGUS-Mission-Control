import { APP_NAME, APP_VERSION_LABEL } from '@config/app';
import styles from './WelcomeScreen.module.css';

/**
 * Initial viewport content shown while no module is mounted.
 *
 * v0.1 spec: simply display the ARGUS wordmark, "Mission Control
 * Initializing..." message and version. Future versions replace
 * this component (or pass children into MainViewport) without
 * touching the shell.
 */
export function WelcomeScreen(): React.JSX.Element {
  return (
    <div className={styles.welcome} aria-live="polite">
      <div className={styles.frame}>
        <span className={styles.bracket} data-corner="tl" aria-hidden="true" />
        <span className={styles.bracket} data-corner="tr" aria-hidden="true" />
        <span className={styles.bracket} data-corner="bl" aria-hidden="true" />
        <span className={styles.bracket} data-corner="br" aria-hidden="true" />

        <div className={styles.content}>
          <span className={styles.eyebrow}>Mission Control</span>
          <h1 className={styles.wordmark}>{APP_NAME}</h1>
          <p className={styles.message}>Mission Control Initializing…</p>
          <span className={styles.version}>{APP_VERSION_LABEL}</span>
        </div>
      </div>
    </div>
  );
}
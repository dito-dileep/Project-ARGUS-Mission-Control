import { APP_NAME } from '@config/app';
import styles from './Logo.module.css';

export interface LogoProps {
  /** Optional compact rendering for tight spaces. */
  readonly compact?: boolean;
}

/**
 * Brand mark for ARGUS. Pure presentational component.
 *
 * The mark is a stylised eye-instrument, evoking the mythological
 * all-seeing guardian while staying engineered and minimal.
 */
export function Logo({ compact = false }: LogoProps): React.JSX.Element {
  return (
    <div className={styles.logo} data-compact={compact}>
      <svg
        className={styles.glyph}
        viewBox="0 0 32 32"
        aria-hidden="true"
        role="presentation"
      >
        <circle cx="16" cy="16" r="14" className={styles.outerRing} />
        <circle cx="16" cy="16" r="8" className={styles.innerRing} />
        <circle cx="16" cy="16" r="3" className={styles.core} />
      </svg>
      {!compact && <span className={styles.wordmark}>{APP_NAME}</span>}
    </div>
  );
}
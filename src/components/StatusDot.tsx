import styles from './StatusDot.module.css';

export type StatusLevel = 'ok' | 'warn' | 'error' | 'info' | 'idle';

export interface StatusDotProps {
  readonly level: StatusLevel;
  readonly label?: string;
}

/**
 * Compact status indicator. Used in TopBar, StatusBar and future
 * diagnostics overlays. Pure presentational — no business logic.
 */
export function StatusDot({
  level,
  label,
}: StatusDotProps): React.JSX.Element {
  return (
    <span className={styles.wrapper} role="status" aria-label={label ?? level}>
      <span className={styles.dot} data-level={level} />
      {label && <span className={styles.label}>{label}</span>}
    </span>
  );
}
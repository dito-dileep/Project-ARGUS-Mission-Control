import styles from './StatusChip.module.css';

export type StatusChipLevel = 'ok' | 'warn' | 'error' | 'info' | 'idle';

export interface StatusChipProps {
  readonly level: StatusChipLevel;
  readonly label: string;
  readonly detail?: string;
  readonly pulse?: boolean;
}

export function StatusChip({
  level,
  label,
  detail,
  pulse = false,
}: StatusChipProps): React.JSX.Element {
  return (
    <span
      className={styles.chip}
      role="status"
      data-level={level}
      data-pulse={pulse}
      aria-label={detail ? `${label}: ${detail}` : label}
    >
      <span className={styles.indicator} aria-hidden="true">
        <span className={styles.dot} />
      </span>
      <span className={styles.label}>{label}</span>
      {detail && <span className={styles.detail}>{detail}</span>}
    </span>
  );
}

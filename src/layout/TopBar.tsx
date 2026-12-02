import { APP_TAGLINE } from '@config/app';
import { Logo } from '@components/Logo';
import { StatusChip } from '@components/StatusChip';
import { useCommandPalette } from '@app/use-command-palette';
import { useThemeManager } from '@theme/use-theme-manager';
import { useMissionStatus } from '@hooks/use-mission-status';
import { isMac } from '@core/platform';
import styles from './TopBar.module.css';

export interface TopBarProps {
  readonly title?: string;
}

export function TopBar({
  title = APP_TAGLINE,
}: TopBarProps): React.JSX.Element {
  const palette = useCommandPalette();
  const themes = useThemeManager();
  const mission = useMissionStatus();
  const activeThemeId = themes?.getActiveId() ?? null;

  const cycleTheme = (): void => {
    if (!themes) return;
    const next = themes.getActiveId() === 'argus.dark' ? 'argus.light' : 'argus.dark';
    themes.activate(next as never);
  };

  const shortcutHint = isMac() ? '⌘K' : 'Ctrl K';
  const isReady = mission?.ready ?? false;

  return (
    <header className={`${styles.topbar} argus-glass-subtle`} role="banner">
      <div className={styles.left}>
        <Logo compact />
        <span className={styles.title}>{title}</span>
      </div>

      <div className={styles.center}>
        <button
          type="button"
          className={styles.searchField}
          onClick={() => palette.open()}
          aria-label="Open command palette"
          data-testid="open-command-palette"
        >
          <svg className={styles.searchIcon} width="15" height="15" viewBox="0 0 14 14" aria-hidden="true">
            <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <line x1="9.5" y1="9.5" x2="13" y2="13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          <span className={styles.searchPlaceholder}>Search commands</span>
          <kbd className={styles.searchKbd}>{shortcutHint}</kbd>
        </button>
      </div>

      <div className={styles.right}>
        <div className={styles.status}>
          <StatusChip
            level={isReady ? 'ok' : 'info'}
            label={isReady ? 'Mission' : 'Boot'}
            detail={isReady ? 'Ready' : mission.label}
            pulse={!isReady}
          />
        </div>

        <button
          type="button"
          className={styles.iconButton}
          onClick={cycleTheme}
          aria-label="Toggle theme"
          title={`Theme: ${activeThemeId ?? 'default'}`}
        >
          <span className={styles.themeIcon} aria-hidden="true">
            {activeThemeId === 'argus.dark' ? '☾' : '☀'}
          </span>
        </button>
      </div>
    </header>
  );
}

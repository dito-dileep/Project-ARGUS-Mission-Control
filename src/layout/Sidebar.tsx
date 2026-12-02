import { useState } from 'react';
import { MODULE_REGISTRY } from '@config/modules';
import { FEATURE_FLAGS } from '@config/features';
import type { ModuleId } from '@config/modules';
import { useCommandPalette } from '@app/use-command-palette';
import { isMac } from '@core/platform';
import styles from './Sidebar.module.css';

export interface SidebarProps {
  readonly active?: ModuleId;
}

const MODULE_GROUPS: ReadonlyArray<{ id: string; label: string; modules: ModuleId[] }> = [
  { id: 'primary', label: 'Primary', modules: ['globe'] },
  { id: 'tracking', label: 'Tracking', modules: ['satellites', 'aircraft', 'ships'] },
  { id: 'environment', label: 'Environment', modules: ['weather', 'telemetry'] },
  { id: 'infrastructure', label: 'Infrastructure', modules: ['server', 'drone', 'iot', 'ai'] },
];

function ModuleButtons({
  expanded,
  active,
  moduleMap,
  focusable = true,
}: {
  readonly expanded: boolean;
  readonly active: ModuleId;
  readonly moduleMap: Map<ModuleId, (typeof MODULE_REGISTRY)[number]>;
  readonly focusable?: boolean;
}): React.JSX.Element {
  return (
    <nav className={styles.nav}>
      {MODULE_GROUPS.map((group) => (
        <div key={group.id} className={styles.group}>
          {expanded && <span className={styles.groupLabel}>{group.label}</span>}
          <ul className={styles.list}>
            {group.modules.map((moduleId) => {
              const module = moduleMap.get(moduleId);
              if (!module) return null;
              const enabled = FEATURE_FLAGS[module.id];
              return (
                <li key={module.id}>
                  <button
                    type="button"
                    className={styles.item}
                    data-active={module.id === active}
                    disabled={!enabled}
                    title={module.description}
                    aria-label={module.label}
                    tabIndex={focusable ? 0 : -1}
                  >
                    <span className={styles.icon} aria-hidden="true">{module.icon}</span>
                    {expanded && (
                      <>
                        <span className={styles.label}>{module.label}</span>
                        {!enabled && <span className={styles.soonDot} aria-label="Coming soon" />}
                      </>
                    )}
                    {module.id === active && <span className={styles.activeGlow} aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar({ active = 'globe' }: SidebarProps): React.JSX.Element {
  const palette = useCommandPalette();
  const [expanded, setExpanded] = useState(false);
  const shortcutLabel = isMac() ? '⌘K' : 'Ctrl+K';
  const moduleMap = new Map(MODULE_REGISTRY.map((m) => [m.id, m]));

  return (
    <aside
      className={styles.rail}
      role="navigation"
      aria-label="Modules"
      data-expanded={expanded}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      <div className={styles.panel}>
        <div className={`${styles.iconShell} argus-glass`} aria-hidden={expanded}>
          <div className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true">◉</span>
          </div>
          <ModuleButtons expanded={false} active={active} moduleMap={moduleMap} focusable={!expanded} />
          <div className={styles.footer}>
            <button
              type="button"
              className={styles.commandButton}
              onClick={() => palette.open()}
              aria-label="Open command palette"
              title={`${shortcutLabel} — Command palette`}
            >
              <span className={styles.commandIcon} aria-hidden="true">⌘</span>
            </button>
          </div>
        </div>

        <div className={`${styles.panelInner} argus-glass-elevated`} aria-hidden={!expanded}>
          <div className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true">◉</span>
            <span className={styles.brandLabel}>Modules</span>
          </div>
          <ModuleButtons expanded active={active} moduleMap={moduleMap} focusable={expanded} />
          <div className={styles.footer}>
            <button
              type="button"
              className={styles.commandButton}
              onClick={() => palette.open()}
              aria-label="Open command palette"
            >
              <span className={styles.commandIcon} aria-hidden="true">⌘</span>
              <span className={styles.commandLabel}>Commands</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          className={styles.expandToggle}
          onClick={() => setExpanded((v) => !v)}
          aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
          aria-expanded={expanded}
        >
          <span className={styles.expandIcon} data-expanded={expanded} aria-hidden="true">›</span>
        </button>
      </div>
    </aside>
  );
}

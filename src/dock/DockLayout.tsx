/**
 * DockLayout — main docking surface renderer.
 *
 * Owns four grid zones (left, right, bottom, center). Floating
 * windows are rendered separately by `WindowRenderer`.
 *
 * Panel bodies are supplied by the owner through the
 * `renderPanelBody` render-prop. The renderer never knows about
 * specific modules.
 */

import type { ReactNode } from 'react';
import { useCallback, useSyncExternalStore } from 'react';
import { useCore } from '../core/state/hooks';
import type {
  DockLayout,
  DockPanelRecord,
  DockZone,
} from './types';
import { DOCK_SERVICE_ID } from './dock-plugin';
import type { DockService } from './types';
import styles from './DockLayout.module.css';

export interface DockLayoutProps {
  /** Center viewport content. */
  readonly children?: ReactNode;
  /** Render-prop for panel bodies. */
  readonly renderPanelBody?: (panel: DockPanelRecord) => ReactNode;
  /** When false, dock chrome stays hidden during boot sequence. */
  readonly interfaceReady?: boolean;
}

const EMPTY_LAYOUT: DockLayout = {
  zones: [],
  panels: [],
  updatedAt: 0,
};

export function DockLayout({
  children,
  renderPanelBody,
  interfaceReady = true,
}: DockLayoutProps): React.JSX.Element {
  const core = useCore();
  const service = core.getServices().get<DockService>(DOCK_SERVICE_ID);
  const layout = useLayout(service);
  const left = layout.zones.find((zone) => zone.zone === 'left');
  const right = layout.zones.find((zone) => zone.zone === 'right');
  const bottom = layout.zones.find((zone) => zone.zone === 'bottom');
  const leftCollapsed = left?.visibility === 'collapsed';
  const rightCollapsed = right?.visibility === 'collapsed';
  const bottomCollapsed = bottom?.visibility === 'collapsed';

  return (
    <div
      className={styles.shell}
      data-interface-ready={interfaceReady}
    >
      <div className={styles.zone} data-zone="center">
        {children}
      </div>
      {!leftCollapsed && (
        <Zone
          zone="left"
          layout={layout}
          service={service}
          renderPanelBody={renderPanelBody}
        />
      )}
      {!rightCollapsed && (
        <Zone
          zone="right"
          layout={layout}
          service={service}
          renderPanelBody={renderPanelBody}
        />
      )}
      {!bottomCollapsed && (
        <Zone
          zone="bottom"
          layout={layout}
          service={service}
          renderPanelBody={renderPanelBody}
        />
      )}
    </div>
  );
}

interface ZoneProps {
  readonly zone: DockZone;
  readonly layout: DockLayout;
  readonly service: DockService | undefined;
  readonly renderPanelBody?: (panel: DockPanelRecord) => ReactNode;
}

function Zone({
  zone,
  layout,
  service,
  renderPanelBody,
}: ZoneProps): React.JSX.Element | null {
  const zoneLayout = layout.zones.find((entry) => entry.zone === zone);
  const panels = layout.panels
    .filter((panel) => panel.zone === zone && panel.active)
    .sort((a, b) => a.order - b.order);
  const activeId = zoneLayout?.activePanelId ?? panels[0]?.id;
  const activePanel = panels.find((panel) => panel.id === activeId) ?? panels[0];

  if (panels.length === 0 || zoneLayout?.visibility === 'collapsed') {
    return null;
  }

  return (
    <div
      className={`${styles.floatingPanel} argus-glass`}
      data-zone={zone}
      role="region"
      aria-label={`${activePanel?.title ?? zone} panel`}
    >
      <div className={styles.tabs} role="tablist">
        {panels.map((panel) => (
          <button
            key={panel.id}
            type="button"
            role="tab"
            className={styles.tab}
            data-active={panel.id === activeId}
            onClick={() => service?.setActivePanel(zone, panel.id)}
            title={panel.title}
          >
            {panel.icon && <span className={styles.icon}>{panel.icon}</span>}
            <span>{panel.title}</span>
          </button>
        ))}
        {zone !== 'center' && service && (
          <button
            type="button"
            className={styles.collapseToggle}
            aria-label={`Collapse ${zone}`}
            onClick={() => service.setZoneVisibility(zone, 'collapsed')}
          >
            ▸
          </button>
        )}
      </div>
      <div className={styles.panel}>
        {activePanel ? (
          <>
            <header className={styles.panelHeader}>
              <span className={styles.panelTitle}>{activePanel.title}</span>
              {service && (
                <button
                  type="button"
                  className={styles.collapseToggle}
                  aria-label={`Collapse ${zone}`}
                  onClick={() => service.setZoneVisibility(zone, 'collapsed')}
                >
                  ▾
                </button>
              )}
            </header>
            <div className={styles.panelBody}>
              {renderPanelBody ? renderPanelBody(activePanel) : null}
            </div>
          </>
        ) : (
          <div className={styles.empty}>No panels registered in {zone}</div>
        )}
      </div>
    </div>
  );
}

function useLayout(service: DockService | undefined): DockLayout {
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!service) return () => undefined;
      return service.subscribe(() => notify());
    },
    [service],
  );
  const getSnapshot = useCallback(
    (): DockLayout => (service ? service.layout() : EMPTY_LAYOUT),
    [service],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
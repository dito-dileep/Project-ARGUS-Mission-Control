/**
 * Framework shell — cinematic mission control layout.
 * Earth fills the viewport; all chrome floats above as glass layers.
 */

import type { ReactNode } from 'react';
import { useMissionStatus } from '@hooks/use-mission-status';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { DockLayout } from '../dock/DockLayout';
import { StatusBar } from '../status/StatusBar';
import { WindowRenderer } from '../windows/WindowRenderer';
import { NotificationOverlay } from '../notifications/NotificationOverlay';
import { CommandPaletteProvider } from '../app/CommandPaletteProvider';
import { DiagnosticsOverlay } from '../components/DiagnosticsOverlay';
import styles from './AppLayout.module.css';

export interface AppLayoutProps {
  readonly children?: ReactNode;
  readonly renderPanelBody?: (panel: import('../dock').DockPanelRecord) => ReactNode;
}

export function AppLayout({ children, renderPanelBody }: AppLayoutProps): React.JSX.Element {
  const mission = useMissionStatus();

  return (
    <CommandPaletteProvider>
      <div
        className={styles.missionShell}
        data-interface-ready={mission.ready}
      >
        <div className={styles.earthLayer}>
          <DockLayout renderPanelBody={renderPanelBody} interfaceReady={mission.ready}>
            {children}
          </DockLayout>
        </div>

        <div className={styles.chromeOverlay} aria-hidden={false}>
          <div className={styles.floatingRail} data-chrome="rail">
            <Sidebar />
          </div>
          <div className={styles.floatingTop} data-chrome="top">
            <TopBar />
          </div>
          <div className={styles.floatingStatus} data-chrome="status">
            <StatusBar />
          </div>
        </div>
      </div>
      <WindowRenderer />
      <NotificationOverlay />
      <DiagnosticsOverlay />
    </CommandPaletteProvider>
  );
}

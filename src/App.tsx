/**
 * @fileoverview App.tsx
 * @description Application root component responsible for top-level layout and view composition.
 */

import type { ReactNode } from 'react';
import { AppLayout } from '@layout/AppLayout';
import type { DockPanelRecord } from '@dock/types';
import { MainViewport } from '@layout/MainViewport';
import { RenderHost } from '@components/RenderHost';
import { MissionExperience } from '@components/MissionExperience';
import { InspectorPanel, INSPECTOR_PANEL_ID } from './inspector/inspector-plugin';

/**
 * Application root.
 *
 * Composes the mission-control shell and supplies viewport + dock panel bodies.
 */
export default function App(): React.JSX.Element {
  const renderPanelBody = (panel: DockPanelRecord): ReactNode => {
    if (panel.id === INSPECTOR_PANEL_ID) {
      return <InspectorPanel />;
    }

    return (
      <div className="argus-panel-placeholder">
        <strong>{panel.title}</strong>
        <p>
          Panel <code>{panel.id}</code> is registered but has no body yet.
        </p>
      </div>
    );
  };

  return (
    <AppLayout renderPanelBody={renderPanelBody}>
      <MainViewport>
        <RenderHost />
        <MissionExperience />
      </MainViewport>
    </AppLayout>
  );
}

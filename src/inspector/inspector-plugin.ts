/**
 * Inspector Plugin — registers the inspector dock panel.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import { DOCK_SERVICE_ID } from '../dock/dock-plugin';
import type { DockService } from '../dock/types';
import { asDockPanelId } from '../dock/types';
import { INSPECTOR_PANEL_ID } from './InspectorPanel';

export const INSPECTOR_PLUGIN_ID = asPluginId('argus.inspector');

export const inspectorPlugin: Plugin = {
  id: INSPECTOR_PLUGIN_ID,
  name: 'Object Inspector',
  version: '0.1.0',
  dependencies: [asPluginId('argus.dock'), asPluginId('argus.objects')],

  start(ctx): void {
    const dock = ctx.services.get<DockService>(DOCK_SERVICE_ID);
    dock?.register({
      id: asDockPanelId(INSPECTOR_PANEL_ID),
      owner: INSPECTOR_PLUGIN_ID,
      zone: 'right',
      title: 'Inspector',
      icon: '◎',
      order: 0,
    });
    dock?.setActivePanel('right', asDockPanelId(INSPECTOR_PANEL_ID));
    ctx.logger.info('Inspector panel registered.');
  },
};

export { InspectorPanel, INSPECTOR_PANEL_ID } from './InspectorPanel';

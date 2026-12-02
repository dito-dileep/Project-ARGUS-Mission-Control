/**
 * Mission Plugin — installs boot sequence orchestration.
 */

import { asPluginId } from '../ids';
import type { Plugin } from '../plugin';
import { MissionBootService, MISSION_BOOT_SERVICE_ID } from './mission-boot';
import { STATUS_SERVICE_ID } from '../../status/status-plugin';
import type { StatusService } from '../../status/types';

export const MISSION_PLUGIN_ID = asPluginId('argus.mission');

export const missionPlugin: Plugin = {
  id: MISSION_PLUGIN_ID,
  name: 'Mission Control',
  version: '0.1.0',
  dependencies: [asPluginId('argus.status')],

  start(ctx): void {
    const status = ctx.services.get<StatusService>(STATUS_SERVICE_ID);
    const boot = new MissionBootService(ctx.bus, ctx.logger, status);
    ctx.services.register(MISSION_BOOT_SERVICE_ID, boot);
    boot.onMissionControlReady();
    ctx.logger.info('Mission boot service installed.');
  },
};

export { MissionBootService, MISSION_BOOT_SERVICE_ID } from './mission-boot';

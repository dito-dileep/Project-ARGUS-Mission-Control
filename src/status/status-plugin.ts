/**
 * StatusPlugin — installs the status framework service.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import { createStatusService } from './status-service';
import type { StatusService } from './types';

export const STATUS_PLUGIN_ID = asPluginId('argus.status');

export const STATUS_SERVICE_ID = 'argus.status.service';

export const statusPlugin: Plugin = {
  id: STATUS_PLUGIN_ID,
  name: 'Status Framework',
  version: '0.1.0',

  start(ctx): void {
    const service = createStatusService({
      bus: ctx.bus,
      logger: ctx.logger,
    });
    ctx.services.register<StatusService>(STATUS_SERVICE_ID, service);
    ctx.logger.info('Status framework installed.');
  },
};
/**
 * PersistencePlugin — installs the persistence service.
 */

import { asPluginId } from '../core/ids';
import type { Plugin } from '../core/plugin';
import { createPersistenceService } from './persistence-service';
import type { PersistenceService } from './types';

export const PERSISTENCE_PLUGIN_ID = asPluginId('argus.persistence');

export const PERSISTENCE_SERVICE_ID = 'argus.persistence.service';

export const persistencePlugin: Plugin = {
  id: PERSISTENCE_PLUGIN_ID,
  name: 'Layout Persistence',
  version: '0.1.0',

  start(ctx): void {
    const service = createPersistenceService({
      bus: ctx.bus,
      logger: ctx.logger,
    });
    ctx.services.register<PersistenceService>(PERSISTENCE_SERVICE_ID, service);
    ctx.logger.info('Persistence service installed.');
  },
};
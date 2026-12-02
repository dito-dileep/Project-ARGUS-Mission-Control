/**
 * Objects Plugin — installs the universal object framework.
 */

import { asPluginId } from '../ids';
import type { Plugin } from '../plugin';
import { ObjectRegistry } from './object-registry';
import { ObjectSelectionService } from './object-selection';
import { registerObjectCommands } from './object-commands';
import { registerLayerCommands } from './layer-commands';
import {
  OBJECT_PLUGIN_ID,
  OBJECT_SERVICE_ID,
  OBJECT_SELECTION_SERVICE_ID,
} from './types';

let cleanupCommands: (() => void) | undefined;

export const objectsPlugin: Plugin = {
  id: asPluginId(OBJECT_PLUGIN_ID),
  name: 'Universal Object Framework',
  version: '0.1.0',
  dependencies: [asPluginId('argus.globe')],

  initialize(ctx): void {
    ctx.logger.info('Object framework initialising.');
  },

  start(ctx): void {
    const registry = new ObjectRegistry(ctx.bus, ctx.logger);
    const selection = new ObjectSelectionService(ctx.bus, ctx.logger);

    ctx.services.register(OBJECT_SERVICE_ID, registry);
    ctx.services.register(OBJECT_SELECTION_SERVICE_ID, selection);

    const objectCleanup = registerObjectCommands({
      commands: ctx.commands,
      services: ctx.services,
      bus: ctx.bus,
    });
    const layerCleanup = registerLayerCommands({
      commands: ctx.commands,
      services: ctx.services,
    });

    cleanupCommands = () => {
      objectCleanup();
      layerCleanup();
    };

    ctx.logger.info('Object framework started.');
  },

  stop(): void {
    cleanupCommands?.();
    cleanupCommands = undefined;
  },

  health(): import('../health').HealthReport {
    return {
      id: OBJECT_PLUGIN_ID,
      status: 'healthy',
      message: 'Universal object framework is available.',
      timestamp: Date.now(),
    };
  },
};

export {
  OBJECT_PLUGIN_ID,
  OBJECT_SERVICE_ID,
  OBJECT_SELECTION_SERVICE_ID,
} from './types';

export type { ArgusObject, ArgusObjectId, ObjectType } from './types';
export { ObjectRegistry } from './object-registry';
export { ObjectSelectionService } from './object-selection';
export { objectFactory } from './object-factory';

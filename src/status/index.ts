/**
 * Public surface of the status subsystem.
 */

export {
  StatusServiceImpl,
  createStatusService,
} from './status-service';
export {
  statusPlugin,
  STATUS_PLUGIN_ID,
  STATUS_SERVICE_ID,
} from './status-plugin';
export { StatusBar } from './StatusBar';
export { asStatusChannelId } from './types';
export type {
  StatusChannelId,
  StatusChannel,
  StatusChannelInput,
  StatusLevel,
  StatusSlot,
  StatusFilter,
  StatusListener,
  StatusService,
  StatusServiceOptions,
  StatusSnapshot,
  StatusEventMap,
  ChannelVisibility,
} from './types';
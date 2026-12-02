/**
 * Public surface of the dock subsystem.
 */

export {
  DockServiceImpl,
  createDockService,
  asDockPanelId,
} from './dock-service';
export {
  dockPlugin,
  DOCK_PLUGIN_ID,
  DOCK_SERVICE_ID,
} from './dock-plugin';
export { DockLayout } from './DockLayout';
export type { DockLayoutProps } from './DockLayout';
export type {
  DockPanelId,
  DockZone,
  ZoneVisibility,
  ZoneSize,
  ZoneLayout,
  DockDescriptor,
  DockPanelRecord,
  DockPanelFilter,
  DockService,
  DockServiceOptions,
  DockError,
  DockOperationResult,
  DockListener,
  DockEventMap,
  DockBus,
  DockEventName,
} from './types';
export type { DockLayout as DockLayoutSnapshot } from './types';
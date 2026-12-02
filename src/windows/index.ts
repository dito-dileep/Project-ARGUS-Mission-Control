/**
 * Public surface of the window manager subsystem.
 */

export {
  WindowServiceImpl,
  createWindowService,
  windowNotFound,
} from './window-service';
export {
  windowPlugin,
  WINDOW_PLUGIN_ID,
  WINDOW_SERVICE_ID,
} from './window-plugin';
export { WindowRenderer } from './WindowRenderer';
export type { WindowRendererProps } from './WindowRenderer';
export {
  useWindows,
  useWindowStack,
  useFocusedWindow,
  useWindow,
} from './useWindows';
export { asWindowId } from './types';
export type {
  WindowId,
  WindowState,
  WindowBounds,
  WindowBoundsConstraints,
  WindowBoundsPatch,
  WindowDescriptor,
  WindowRecord,
  WindowOpenOptions,
  WindowFilter,
  WindowService,
  WindowServiceOptions,
  WindowListener,
  WindowChangeListener,
  WindowOperationResult,
  WindowError,
  WindowEventMap,
} from './types';
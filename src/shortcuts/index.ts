/**
 * Public surface of the shortcut subsystem.
 */

export {
  ShortcutServiceImpl,
  createShortcutService,
} from './shortcut-service';
export {
  shortcutPlugin,
  SHORTCUT_PLUGIN_ID,
  SHORTCUT_SERVICE_ID,
} from './shortcut-plugin';
export { asChord } from './types';
export type {
  Chord,
  Modifier,
  ShortcutParts,
  ShortcutScope,
  ShortcutRecord,
  ShortcutRegistration,
  ShortcutConflict,
  ShortcutError,
  ShortcutRegisterResult,
  ShortcutDispatchResult,
  ShortcutListener,
  ShortcutService,
  ShortcutServiceOptions,
  ShortcutEventMap,
} from './types';
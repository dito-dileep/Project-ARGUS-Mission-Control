/**
 * Central registry of every subsystem event map that contributes to
 * the core's typed `EventBus`.
 *
 * Why central? Subsystems outside `src/core/` (theme, notifications,
 * windows, dock, shortcuts, status, persistence, command palette)
 * cannot import from `core.ts` (circular), but their events must be
 * visible to `CoreEventMap` so subscribers see typed payloads.
 *
 * Adding a new subsystem = (1) add its event map here, (2) extend
 * `FrameworkEventMap` below. Nothing else changes.
 */

import type { ThemeEventMap } from '../../theme/types';
import type { NotificationEventMap } from '../../notifications/types';
import type { WindowEventMap } from '../../windows/types';
import type { DockEventMap } from '../../dock/types';
import type { ShortcutEventMap } from '../../shortcuts/types';
import type { StatusEventMap } from '../../status/types';
import type { PersistenceEventMap } from '../../persistence/types';
import type { CommandPaletteEventMap } from '../../command-palette/types';

/**
 * Union of every framework event map. `CoreEventMap` extends this
 * so consumers of the core's bus get full typing for free.
 */
export interface FrameworkEventMap
  extends
    ThemeEventMap,
    NotificationEventMap,
    WindowEventMap,
    DockEventMap,
    ShortcutEventMap,
    StatusEventMap,
    PersistenceEventMap,
    CommandPaletteEventMap {}
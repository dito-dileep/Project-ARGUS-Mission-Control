/**
 * Shortcut subsystem — public types.
 *
 * The shortcut manager centralises keyboard bindings and dispatches
 * them through the CommandRegistry. Plugins register shortcuts and
 * the manager surfaces conflicts at registration time.
 *
 * Shortcuts are stored as normalised `Chord` strings
 * (e.g. `Mod+K`, `Ctrl+Shift+P`, `Mod+/`).
 */

import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import type { CommandId } from '../core/ids';
import type { PluginId } from '../core/ids';

/**
 * Single key chord, normalised. Stored as a sorted, lowercased string
 * of `Modifier+Key` joined by `+`. Display form is reconstructed from
 * the underlying pieces when needed.
 */
export type Chord = string & { readonly __brand: 'Chord' };

/** Cast a plain string into a `Chord`. */
export function asChord(value: string): Chord {
  return value as Chord;
}

/** Modifier tokens supported by the manager. */
export type Modifier = 'Mod' | 'Ctrl' | 'Shift' | 'Alt' | 'Meta';

/** A logical shortcut — modifier set + key. */
export interface ShortcutParts {
  readonly modifiers: ReadonlyArray<Modifier>;
  readonly key: string;
}

/** Registration scope. `global` matches anywhere; `input` matches outside form fields. */
export type ShortcutScope = 'global' | 'input';

/** Registration record. */
export interface ShortcutRecord {
  readonly chord: Chord;
  readonly parts: ShortcutParts;
  readonly commandId: CommandId;
  readonly owner: PluginId | 'argus.shell';
  readonly scope: ShortcutScope;
  readonly description?: string;
  /** When true, the shortcut keeps its native event (e.g. browser default). */
  readonly allowInInputs?: boolean;
  readonly registeredAt: number;
}

/** Conflict severity. */
export type ShortcutConflict =
  | 'duplicate'
  | 'browser-reserved'
  | 'modifier-only';

/** Failure result returned by `register`. */
export type ShortcutRegisterResult =
  | { readonly ok: true; readonly record: ShortcutRecord }
  | { readonly ok: false; readonly error: ShortcutError };

export type ShortcutError =
  | { readonly kind: 'conflict'; readonly chord: Chord; readonly existing: ShortcutRecord; readonly severity: ShortcutConflict }
  | { readonly kind: 'invalid-chord'; readonly reason: string }
  | { readonly kind: 'command-not-found'; readonly commandId: CommandId }
  | { readonly kind: 'not-found'; readonly chord: Chord };

/** Result of a manual dispatch attempt. */
export type ShortcutDispatchResult =
  | { readonly ok: true; readonly commandId: CommandId }
  | { readonly ok: false; readonly error: ShortcutError };

/** Listener invoked on every registry mutation. */
export type ShortcutListener = (records: ReadonlyArray<ShortcutRecord>) => void;

/** Public service surface. */
export interface ShortcutService {
  register(input: ShortcutRegistration): ShortcutRegisterResult;
  unregister(chord: Chord): ShortcutError | undefined;
  list(): ReadonlyArray<ShortcutRecord>;
  listByOwner(owner: PluginId | 'argus.shell'): ReadonlyArray<ShortcutRecord>;
  get(chord: Chord): ShortcutRecord | undefined;
  /** Return all chords whose registration would conflict with `parts`. */
  detectConflicts(parts: ShortcutParts, owner: PluginId | 'argus.shell'): ReadonlyArray<ShortcutRecord>;
  /** Format a chord for display. */
  format(chord: Chord): string;
  /** Normalise a chord from any case/style. */
  normalise(raw: string): Chord;
  /** Subscribe to registry changes. */
  subscribe(listener: ShortcutListener): () => void;
  /** Remove every binding owned by `owner`. */
  unregisterByOwner(owner: PluginId | 'argus.shell'): number;
}

export interface ShortcutRegistration {
  readonly chord: Chord | string;
  readonly commandId: CommandId;
  readonly owner: PluginId | 'argus.shell';
  readonly scope?: ShortcutScope;
  readonly description?: string;
  readonly allowInInputs?: boolean;
}

export interface ShortcutServiceOptions {
  readonly bus: EventBus<ShortcutEventMap>;
  readonly logger: Logger;
  /**
   * Reserved browser shortcuts that cannot be overridden without
   * opting in. Default list includes Cmd+L, Cmd+T, Cmd+W on Mac.
   */
  readonly reservedChords?: ReadonlyArray<Chord>;
}

export interface ShortcutEventMap extends Record<string, unknown[]> {
  'shortcut:registered': [ShortcutRecord];
  'shortcut:unregistered': [Chord];
  'shortcut:triggered': [Chord, CommandId];
  'shortcut:conflict-detected': [Chord, ShortcutRecord, ShortcutRecord];
}
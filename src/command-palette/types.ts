/**
 * Command palette subsystem — public types.
 *
 * The palette is a thin React overlay on top of the CommandRegistry.
 * It is a pure consumer: it queries commands, presents them, and
 * dispatches selections through the registry. No command logic
 * lives here.
 */

import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import type { CommandRegistry } from '../core/command';
import type { CommandId } from '../core/ids';

/** Stable identifier for a recent-commands entry. */
export type RecentEntryId = string & { readonly __brand: 'RecentEntryId' };

/** Cast a plain string into a `RecentEntryId`. */
export function asRecentEntryId(value: string): RecentEntryId {
  return value as RecentEntryId;
}

/** Result of a search query — entries ranked by relevance. */
export interface PaletteEntry {
  readonly commandId: CommandId;
  readonly title: string;
  readonly description?: string;
  readonly category?: string;
  readonly tags: ReadonlyArray<string>;
  readonly score: number;
  /** Highlight indices in the title (start, end) pairs, in characters. */
  readonly highlights: ReadonlyArray<readonly [number, number]>;
}

/** Configuration for the palette. */
export interface PaletteConfig {
  readonly maxResults: number;
  readonly historyCapacity: number;
  /** When true, hidden commands are included in results. */
  readonly includeHidden: boolean;
}

export interface PaletteService {
  search(query: string): ReadonlyArray<PaletteEntry>;
  recordRecent(commandId: CommandId): void;
  recent(): ReadonlyArray<CommandId>;
  clearRecent(): void;
  subscribe(listener: PaletteListener): () => void;
  setConfig(patch: Partial<PaletteConfig>): void;
}

export type PaletteListener = (entries: ReadonlyArray<PaletteEntry>) => void;

export interface PaletteServiceOptions {
  readonly bus: EventBus<CommandPaletteEventMap>;
  readonly logger: Logger;
  readonly commands: CommandRegistry;
  readonly config?: Partial<PaletteConfig>;
}

/** Public events emitted on the bus. */
export interface CommandPaletteEventMap extends Record<string, unknown[]> {
  'palette:opened': [];
  'palette:closed': [];
  'palette:searched': [string];
  'palette:executed': [CommandId];
  'palette:recent-changed': [ReadonlyArray<CommandId>];
}
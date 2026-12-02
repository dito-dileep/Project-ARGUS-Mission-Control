/**
 * PaletteService — search & recent-commands tracker for the command
 * palette UI.
 *
 * The service is a thin layer over the CommandRegistry. It does not
 * contain any commands itself; it queries the registry, ranks matches,
 * and records recent executions. UI rendering lives in the React
 * component.
 */

import { asEventName } from '../core/ids';
import type { CommandId } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import type { CommandRegistry } from '../core/command';
import type { Command } from '../core/command';
import { Store } from '../core/state/store';
import type { Store as StoreType } from '../core/state/store';
import type {
  CommandPaletteEventMap,
  PaletteConfig,
  PaletteEntry,
  PaletteListener,
  PaletteService,
  PaletteServiceOptions,
} from './types';

const DEFAULT_CONFIG: PaletteConfig = {
  maxResults: 80,
  historyCapacity: 24,
  includeHidden: false,
};

interface Scoring {
  readonly score: number;
  readonly highlights: ReadonlyArray<readonly [number, number]>;
}

/**
 * Tokenise a query string into lowercase terms.
 */
function tokenise(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

/**
 * Compute a fuzzy score for a haystack against a query.
 * - exact substring match wins
 * - all-token match scores next
 * - partial match scores last
 */
function score(haystack: string, queryTokens: string[]): Scoring | undefined {
  const lower = haystack.toLowerCase();
  const highlights: Array<readonly [number, number]> = [];
  let scoreTotal = 0;
  let cursor = 0;
  let lastIndex = -1;
  let allMatched = true;
  for (const token of queryTokens) {
    const idx = lower.indexOf(token, cursor);
    if (idx < 0) {
      allMatched = false;
      continue;
    }
    if (idx === 0 || lower[idx - 1] === ' ' || lower[idx - 1] === '/' || lower[idx - 1] === '-') {
      scoreTotal += 4;
    } else {
      scoreTotal += 2;
    }
    highlights.push([idx, idx + token.length] as const);
    cursor = idx + token.length;
    lastIndex = Math.max(lastIndex, idx + token.length);
  }
  if (highlights.length === 0) return undefined;
  if (!allMatched && highlights.length < queryTokens.length) return undefined;
  void lastIndex;
  return { score: scoreTotal, highlights };
}

export class PaletteServiceImpl implements PaletteService {
  private readonly bus: EventBus<CommandPaletteEventMap>;
  private readonly logger: Logger;
  private readonly commands: CommandRegistry;
  private config: PaletteConfig;
  private recentIds: CommandId[] = [];
  private readonly listeners = new Set<PaletteListener>();
  private readonly store: StoreType<ReadonlyArray<PaletteEntry>>;

  public constructor(options: PaletteServiceOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.commands = options.commands;
    this.config = { ...DEFAULT_CONFIG, ...(options.config ?? {}) };
    this.store = new Store<ReadonlyArray<PaletteEntry>>([]);
    this.logger.debug('Palette service installed.');

    // Track recent commands as they're executed.
    this.bus.subscribe('command:executed' as never, ((...args: unknown[]) => {
      const [commandId] = args as [CommandId];
      this.recordRecent(commandId);
    }) as never);
  }

  public search(query: string): ReadonlyArray<PaletteEntry> {
    const tokens = tokenise(query);
    const commands = this.commands.list();
    const visible = this.config.includeHidden
      ? commands
      : commands.filter((command) => !command.metadata.hidden);

    const entries: PaletteEntry[] = [];
    for (const command of visible) {
      const entry = this.toEntry(command, tokens);
      if (entry) entries.push(entry);
    }
    entries.sort((a, b) => b.score - a.score);
    const top = entries.slice(0, this.config.maxResults);
    this.store.set(top);
    return top;
  }

  public recordRecent(commandId: CommandId): void {
    const without = this.recentIds.filter((id) => id !== commandId);
    this.recentIds = [commandId, ...without].slice(0, this.config.historyCapacity);
    this.bus.publish(asEventName('palette:recent-changed'), this.recentIds);
  }

  public recent(): ReadonlyArray<CommandId> {
    return this.recentIds.slice();
  }

  public clearRecent(): void {
    this.recentIds = [];
    this.bus.publish(asEventName('palette:recent-changed'), this.recentIds);
  }

  public setConfig(patch: Partial<PaletteConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  public subscribe(listener: PaletteListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Return the reactive store powering search results. */
  public getStore(): StoreType<ReadonlyArray<PaletteEntry>> {
    return this.store;
  }

  private toEntry(command: Command<unknown[], unknown>, tokens: string[]): PaletteEntry | undefined {
    if (tokens.length === 0) {
      const tags = command.metadata.tags ?? [];
      return {
        commandId: command.id,
        title: command.metadata.title,
        ...(command.metadata.description ? { description: command.metadata.description } : {}),
        ...(command.metadata.category ? { category: command.metadata.category } : {}),
        tags,
        score: 0,
        highlights: [],
      };
    }

    let bestScore = 0;
    let bestHighlights: ReadonlyArray<readonly [number, number]> = [];
    let matched = false;

    const titleScore = score(command.metadata.title, tokens);
    if (titleScore) {
      matched = true;
      if (titleScore.score > bestScore) {
        bestScore = titleScore.score;
        bestHighlights = titleScore.highlights;
      }
    }
    const descriptionScore = command.metadata.description
      ? score(command.metadata.description, tokens)
      : undefined;
    if (descriptionScore) {
      matched = true;
      if (descriptionScore.score + 1 > bestScore) {
        bestScore = descriptionScore.score + 1;
        bestHighlights = descriptionScore.highlights;
      }
    }
    const categoryScore = command.metadata.category
      ? score(command.metadata.category, tokens)
      : undefined;
    if (categoryScore) {
      matched = true;
      if (categoryScore.score + 2 > bestScore) {
        bestScore = categoryScore.score + 2;
        bestHighlights = categoryScore.highlights;
      }
    }
    for (const tag of command.metadata.tags ?? []) {
      const tagScore = score(tag, tokens);
      if (tagScore) {
        matched = true;
        if (tagScore.score + 3 > bestScore) {
          bestScore = tagScore.score + 3;
          bestHighlights = tagScore.highlights;
        }
      }
    }

    if (!matched) return undefined;

    return {
      commandId: command.id,
      title: command.metadata.title,
      ...(command.metadata.description ? { description: command.metadata.description } : {}),
      ...(command.metadata.category ? { category: command.metadata.category } : {}),
      tags: command.metadata.tags ?? [],
      score: bestScore,
      highlights: bestHighlights,
    };
  }
}

export function createPaletteService(
  options: PaletteServiceOptions,
): PaletteServiceImpl {
  return new PaletteServiceImpl(options);
}
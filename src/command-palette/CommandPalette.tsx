/**
 * CommandPalette — global VS Code-style command launcher.
 *
 * Auto-discovers every command registered in the `CommandRegistry`.
 * No commands are hardcoded — adding a new command via
 * `commands.register` immediately surfaces it in the palette.
 *
 * Opens via the `palette:open` command (registered by the plugin
 * suite) or directly via the React component.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCore } from '../core/state/hooks';
import type { CommandId } from '../core/ids';
import type { PaletteEntry } from './types';
import { PALETTE_SERVICE_ID } from './palette-plugin';
import type { PaletteService } from './types';
import styles from './CommandPalette.module.css';

export interface CommandPaletteProps {
  /** When true, the palette is rendered. */
  readonly open: boolean;
  /** Called when the palette requests close. */
  readonly onClose: () => void;
}

interface EntryRowProps {
  readonly entry: PaletteEntry;
  readonly active: boolean;
  readonly shortcut?: string;
  readonly onActivate: (id: CommandId) => void;
  readonly onHover: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: CommandPaletteProps): React.JSX.Element | null {
  const core = useCore();
  const service = core.getServices().get<PaletteService>(PALETTE_SERVICE_ID);
  const commands = core.getCommands();
  const shortcuts = useShortcutMap(core);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const entries = useMemo<ReadonlyArray<PaletteEntry>>(() => {
    if (!service) return [];
    return service.search(query);
  }, [service, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return undefined;
    }
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (activeIndex >= entries.length) setActiveIndex(0);
  }, [entries.length, activeIndex]);

  const executeCommand = useCallback(
    async (commandId: CommandId) => {
      onClose();
      await commands.execute(commandId as never, []);
      if (service) service.recordRecent(commandId);
    },
    [commands, onClose, service],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((idx) => Math.min(idx + 1, Math.max(0, entries.length - 1)));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((idx) => Math.max(0, idx - 1));
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const entry = entries[activeIndex];
        if (entry) void executeCommand(entry.commandId);
      }
    },
    [entries, activeIndex, executeCommand],
  );

  if (!open) return null;

  const container = typeof document !== 'undefined' ? document.body : null;
  if (!container) return null;

  return createPortal(
    <div className={styles.overlay} role="dialog" aria-label="Command palette">
      <div className={`${styles.panel} argus-glass-elevated`} role="presentation">
        <div className={styles.searchRow}>
          <span className={styles.searchLabel}>CMDS</span>
          <input
            ref={inputRef}
            type="text"
            className={styles.searchInput}
            placeholder="Type a command or search…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
          />
          <span className={styles.kbdHint}>ESC</span>
        </div>
        <div className={styles.results} ref={resultsRef}>
          {entries.length === 0 ? (
            <div className={styles.empty}>No matching commands</div>
          ) : (
            entries.map((entry, index) => (
              <EntryRow
                key={entry.commandId}
                entry={entry}
                active={index === activeIndex}
                shortcut={shortcuts.get(entry.commandId)}
                onActivate={executeCommand}
                onHover={() => setActiveIndex(index)}
              />
            ))
          )}
        </div>
      </div>
    </div>,
    container,
  );
}

function EntryRow({
  entry,
  active,
  shortcut,
  onActivate,
  onHover,
}: EntryRowProps): React.JSX.Element {
  return (
    <div
      className={styles.entry}
      data-active={active}
      onMouseDown={(event) => {
        event.preventDefault();
        onActivate(entry.commandId);
      }}
      onMouseMove={onHover}
    >
      <div className={styles.entryHeader}>
        <span className={styles.entryTitle}>{renderHighlighted(entry)}</span>
        {shortcut && <span className={styles.entryShortcut}>{shortcut}</span>}
      </div>
      {entry.description && (
        <span className={styles.entryDescription}>{entry.description}</span>
      )}
      {(entry.category || entry.tags.length > 0) && (
        <span className={styles.entryMeta}>
          {entry.category && (
            <span className={styles.categoryTag}>{entry.category}</span>
          )}
          {entry.tags.slice(0, 3).map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </span>
      )}
    </div>
  );
}

function renderHighlighted(entry: PaletteEntry): React.ReactNode {
  if (entry.highlights.length === 0) return entry.title;
  const title = entry.title;
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  const sorted = [...entry.highlights].sort((a, b) => a[0] - b[0]);
  for (const [start, end] of sorted) {
    if (cursor < start) nodes.push(title.slice(cursor, start));
    nodes.push(
      <mark key={`${start}-${end}`} className={styles.highlight}>
        {title.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }
  if (cursor < title.length) nodes.push(title.slice(cursor));
  return nodes;
}

function useShortcutMap(core: ReturnType<typeof useCore>): Map<CommandId, string> {
  const map = useMemo(() => new Map<CommandId, string>(), []);
  useEffect(() => {
    type ShortcutServiceLike = {
      list(): ReadonlyArray<{ commandId: CommandId; chord: string }>;
      subscribe(listener: (records: ReadonlyArray<{ commandId: CommandId; chord: string }>) => void): () => void;
    };
    const registry = core.getServices().get<ShortcutServiceLike>('argus.shortcuts.service');
    if (!registry) return undefined;
    const update: Parameters<ShortcutServiceLike['subscribe']>[0] = (records) => {
      map.clear();
      for (const record of records) {
        map.set(record.commandId, record.chord);
      }
    };
    update(registry.list());
    return registry.subscribe(update);
  }, [core, map]);
  return map;
}

/**
 * Helper functions live in ./helpers.ts so that fast-refresh can keep
 * this file purely component exports.
 */
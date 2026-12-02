/**
 * CommandPaletteProvider — owns the open/close state of the palette
 * and exposes a context for any component (typically `TopBar`) to
 * trigger the palette.
 *
 * The provider also subscribes to the `palette:opened` /
 * `palette:closed` bus events so external callers (commands,
 * notifications, keyboard shortcuts) can request the palette
 * without coupling to React state.
 *
 * The hook consumers should use lives in `use-command-palette.ts`
 * so this file only exports React components (fast-refresh friendly).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useCore } from '../core/state/hooks';
import { CommandPalette } from '../command-palette/CommandPalette';
import { SHORTCUT_SERVICE_ID } from '../shortcuts/shortcut-plugin';
import type { ShortcutService } from '../shortcuts';
import { PaletteContext } from './use-command-palette';

export function CommandPaletteProvider({
  children,
}: {
  readonly children: ReactNode;
}): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((value) => !value), []);
  const value = useMemo(
    () => ({ open, close, toggle, isOpen }),
    [open, close, toggle, isOpen],
  );

  return (
    <PaletteContext.Provider value={value}>
      {children}
      <PaletteHotkey isOpen={isOpen} onOpen={open} onClose={close} />
      <PaletteBusBridge isOpen={isOpen} onOpen={open} onClose={close} />
      <CommandPalette open={isOpen} onClose={close} />
    </PaletteContext.Provider>
  );
}

/** Listens for the `palette:opened` / `palette:closed` bus events. */
function PaletteBusBridge({
  isOpen,
  onOpen,
  onClose,
}: {
  readonly isOpen: boolean;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}): React.JSX.Element | null {
  const core = useCore();
  useEffect(() => {
    const bus = core.getEventBus();
    const openSubscription = bus.subscribe('palette:opened' as never, () => onOpen());
    const closeSubscription = bus.subscribe('palette:closed' as never, () => onClose());
    return () => {
      bus.unsubscribe(openSubscription);
      bus.unsubscribe(closeSubscription);
    };
  }, [core, onOpen, onClose]);
  // Avoid unused warning; the value is read implicitly by closures.
  void isOpen;
  return null;
}

function PaletteHotkey({
  isOpen,
  onOpen,
  onClose,
}: {
  readonly isOpen: boolean;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}): React.JSX.Element | null {
  const core = useCore();
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handler = (event: KeyboardEvent): void => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;
      if (event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (isOpen) onClose();
        else onOpen();
      } else if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onOpen, onClose]);

  // Register the keyboard chord against the shortcut service.
  // The command itself is registered in bootstrap.ts so we don't
  // duplicate it here.
  useEffect(() => {
    const service = core.getServices().get<ShortcutService>(SHORTCUT_SERVICE_ID);
    if (!service) return;
    const result = service.register({
      chord: 'mod+k' as never,
      commandId: 'argus.command-palette.open' as never,
      owner: 'argus.shell',
      scope: 'global',
      description: 'Open the command palette',
    });
    if (!result.ok) {
      core.getLogger().debug('mod+k shortcut registration skipped.', result.error);
      return;
    }
    return () => {
      service.unregister('mod+k' as never);
    };
  }, [core]);

  return null;
}

/**
 * Hook used by TopBar / Sidebar to trigger the palette.
 *
 * Lives in its own file (not next to `CommandPaletteProvider`) so the
 * provider module exports only React components — keeping fast-refresh
 * behavior predictable during development.
 */

import { createContext, useContext } from 'react';

export interface PaletteContextValue {
  readonly open: () => void;
  readonly close: () => void;
  readonly toggle: () => void;
  readonly isOpen: boolean;
}

export const PaletteContext = createContext<PaletteContextValue | null>(null);

export function useCommandPalette(): PaletteContextValue {
  const ctx = useContext(PaletteContext);
  if (!ctx) {
    return {
      open: () => undefined,
      close: () => undefined,
      toggle: () => undefined,
      isOpen: false,
    };
  }
  return ctx;
}

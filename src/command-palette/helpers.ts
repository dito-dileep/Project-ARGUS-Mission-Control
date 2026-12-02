/**
 * Helpers exported alongside the CommandPalette component.
 */

import { asCommandId } from '../core/ids';
import type { Command } from '../core/command';
import type { CommandMetadata } from '../core/command';

/** Helper for callers that want to open the palette from a command. */
export function makeOpenPaletteCommand(
  open: () => void,
): Command<unknown[], void> {
  return {
    id: asCommandId('argus.command-palette.open'),
    metadata: {
      title: 'Open Command Palette',
      description: 'Display the global command palette.',
      category: 'View',
      tags: ['palette', 'search', 'command'],
    },
    async execute() {
      open();
      return { ok: true, value: undefined };
    },
  };
}

/** Helper exported for unit tests. */
export function commandMetadata(command: Command<unknown[], unknown>): CommandMetadata {
  return command.metadata;
}
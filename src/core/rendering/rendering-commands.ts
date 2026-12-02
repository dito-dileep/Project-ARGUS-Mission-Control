/**
 * Rendering and diagnostics commands for the command palette.
 */

import { asCommandId } from '../ids';
import type { Command, CommandContext } from '../command';
import { ok } from '../types';
import type { GlobeRendererService } from './GlobeRendererService';
import type { ViewState } from './RendererInterface';

export const RENDERING_COMMAND_IDS = {
  resetView: 'argus.renderer.reset-view',
  toggleDiagnostics: 'argus.diagnostics.toggle-overlay',
} as const;

export function buildRenderingCommands(args: {
  getService: () => GlobeRendererService | null;
  getDefaultView: () => ViewState;
  toggleDiagnostics: () => void;
}): ReadonlyArray<Command<unknown[], unknown>> {
  return [
    {
      id: asCommandId(RENDERING_COMMAND_IDS.resetView),
      metadata: {
        title: 'Renderer — Reset View',
        description: 'Fly the camera back to the default globe view.',
        category: 'Globe',
        tags: ['renderer', 'camera', 'globe'],
      },
      async execute(_args: unknown[], _ctx: CommandContext) {
        const service = args.getService();
        if (service?.isReady()) {
          await service.updateView(args.getDefaultView(), 1500);
        }
        return ok(undefined);
      },
    },
    {
      id: asCommandId(RENDERING_COMMAND_IDS.toggleDiagnostics),
      metadata: {
        title: 'Toggle Diagnostics Overlay',
        description: 'Show or hide the development diagnostics overlay.',
        category: 'Diagnostics',
        tags: ['diagnostics', 'debug', 'overlay'],
      },
      async execute(_args: unknown[], _ctx: CommandContext) {
        args.toggleDiagnostics();
        return ok(undefined);
      },
    },
  ];
}

/**
 * Framework bootstrap — installs every framework plugin and registers
 * built-in commands. Called once at application start.
 *
 * Plugin order matters only for explicit dependencies; topological
 * sorting handles implicit ones.
 */

import { asCommandId } from '../core/ids';
import type { CoreEngine } from '../core/core';
import type { Plugin } from '../core/plugin';
import type { Command } from '../core/command';
import type { CommandContext } from '../core/command';
import type { CommandMetadata } from '../core/command';
import { themePlugin } from '../theme/theme-plugin';
import { notificationPlugin } from '../notifications/notification-plugin';
import { persistencePlugin } from '../persistence/persistence-plugin';
import { windowPlugin } from '../windows/window-plugin';
import { dockPlugin } from '../dock/dock-plugin';
import { shortcutPlugin } from '../shortcuts/shortcut-plugin';
import { statusPlugin } from '../status/status-plugin';
import { palettePlugin } from '../command-palette/palette-plugin';
import { orbitPlugin } from '../modules/orbit/plugin/orbit-plugin';
import { renderingPlugin } from '../core/rendering/rendering-plugin';
import { globePlugin } from '../modules/globe/globe-plugin';
import { objectsPlugin } from '../core/objects/objects-plugin';
import { missionPlugin } from '../core/mission/mission-plugin';
import { inspectorPlugin } from '../inspector/inspector-plugin';

/**
 * Every framework plugin in registration order. Topological start
 * is performed by the plugin manager.
 */
export const FRAMEWORK_PLUGINS: ReadonlyArray<Plugin> = [
  themePlugin,
  notificationPlugin,
  persistencePlugin,
  windowPlugin,
  dockPlugin,
  shortcutPlugin,
  statusPlugin,
  missionPlugin,
  palettePlugin,
  renderingPlugin,
  globePlugin,
  objectsPlugin,
  inspectorPlugin,
  orbitPlugin,
];

/**
 * Built-in commands the framework exposes by default. Plugins may
 * add their own commands at any time through `core.getCommands()`.
 */
export interface BuiltInCommand {
  readonly metadata: CommandMetadata;
  readonly handler: (ctx: CommandContext) => Promise<unknown> | unknown;
}

export function buildBuiltInCommands(args: {
  openPalette: () => void;
  switchTheme: (themeId: string) => void;
  cycleTheme: () => void;
  showAbout: () => void;
  toggleNotifications: () => void;
  resetLayout: () => void;
}): ReadonlyArray<Command<unknown[], unknown>> {
  const make = (
    id: string,
    title: string,
    handler: () => unknown,
    metadata: CommandMetadata,
  ): Command<unknown[], unknown> => ({
    id: asCommandId(id),
    metadata: { ...metadata, title },
    async execute() {
      handler();
      return { ok: true, value: undefined };
    },
  });

  return [
    make(
      'argus.command-palette.open',
      'Show Command Palette',
      args.openPalette,
      {
        title: 'Show Command Palette',
        description: 'Open the global command palette.',
        category: 'View',
        tags: ['palette', 'search', 'command'],
      },
    ),
    make(
      'argus.theme.toggle',
      'Toggle Theme',
      args.cycleTheme,
      {
        title: 'Toggle Theme',
        description: 'Switch between dark and light themes.',
        category: 'View',
        tags: ['theme', 'appearance'],
      },
    ),
    make(
      'argus.theme.dark',
      'Use Dark Theme',
      () => args.switchTheme('argus.dark'),
      {
        title: 'Use Dark Theme',
        description: 'Switch to the Mission Dark theme.',
        category: 'View',
        tags: ['theme', 'dark'],
      },
    ),
    make(
      'argus.theme.light',
      'Use Light Theme',
      () => args.switchTheme('argus.light'),
      {
        title: 'Use Light Theme',
        description: 'Switch to the Daylight theme.',
        category: 'View',
        tags: ['theme', 'light'],
      },
    ),
    make(
      'argus.about',
      'About ARGUS',
      args.showAbout,
      {
        title: 'About ARGUS',
        description: 'Show version and build information.',
        category: 'Help',
        tags: ['about', 'version'],
      },
    ),
    make(
      'argus.notifications.clear',
      'Clear All Notifications',
      args.toggleNotifications,
      {
        title: 'Clear All Notifications',
        description: 'Dismiss every active notification.',
        category: 'View',
        tags: ['notifications', 'clear'],
      },
    ),
    make(
      'argus.layout.reset',
      'Reset Layout',
      args.resetLayout,
      {
        title: 'Reset Layout',
        description: 'Restore the default workspace layout.',
        category: 'Layout',
        tags: ['layout', 'reset'],
      },
    ),
  ];
}

/**
 * Register every framework plugin with the engine and start them.
 */
export async function bootstrapFramework(
  core: CoreEngine,
  builtInCommands: ReadonlyArray<Command<unknown[], unknown>>,
): Promise<void> {
  const plugins = core.getPlugins();
  const commands = core.getCommands();

  for (const plugin of FRAMEWORK_PLUGINS) {
    plugins.register(plugin);
  }

  for (const command of builtInCommands) {
    commands.register(command);
  }

  await plugins.startAll();
}
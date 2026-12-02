/**
 * Layout persistence — high-level coordinator that persists layout
 * state across the framework subsystems (theme, dock, windows,
 * sidebar, workspace).
 *
 * Designed to be cloud-sync-ready: the persistence layer is
 * abstracted behind `PersistenceService`, so swapping in a remote
 * adapter requires no changes here.
 */

import type { Logger } from '../core/logger';
import { asThemeId, ThemeManager } from '../theme';
import type { ThemeId } from '../theme';
import { asDockPanelId } from '../dock';
import type { DockService, DockLayout as DockLayoutSnapshot } from '../dock/types';
import { asPersistenceNamespace } from './types';
import type { PersistenceBucket, PersistenceService } from './types';
import { DOCK_SERVICE_ID } from '../dock/dock-plugin';
import { THEME_SERVICE_ID } from '../theme/theme-plugin';

export interface PersistedTheme {
  readonly themeId: ThemeId;
}

export interface PersistedDock {
  readonly layout: DockLayoutSnapshot;
}

export interface PersistedSidebar {
  readonly collapsed: boolean;
}

export interface PersistedWindow {
  readonly id: string;
  readonly visible: boolean;
  readonly state: string;
}

export interface PersistedWorkspace {
  readonly activeModule: string | null;
  readonly recentCommands: ReadonlyArray<string>;
}

export interface PersistedLayout {
  theme?: PersistedTheme;
  dock?: PersistedDock;
  sidebar?: PersistedSidebar;
  windows?: ReadonlyArray<PersistedWindow>;
  workspace?: PersistedWorkspace;
}

export interface LayoutPersistenceOptions {
  readonly logger: Logger;
  readonly persistence: PersistenceService;
  /** Optional override for the namespace — defaults to `argus.layout`. */
  readonly namespace?: string;
}

const DEFAULT_NAMESPACE = 'argus.layout';

export class LayoutPersistence {
  private readonly logger: Logger;
  private readonly bucket: PersistenceBucket<PersistedLayout>;

  public constructor(options: LayoutPersistenceOptions) {
    this.logger = options.logger;
    this.bucket = options.persistence.bucket<PersistedLayout>(
      asPersistenceNamespace(options.namespace ?? DEFAULT_NAMESPACE),
    );
  }

  public restore(core: {
    getServices(): { get<T>(id: string): T | undefined };
  }): PersistedLayout | undefined {
    const layout = this.bucket.get('current');
    if (!layout) return undefined;

    const themes = core.getServices().get<ThemeManager>(THEME_SERVICE_ID);
    if (themes && layout.theme) {
      const result = themes.ensureActive(layout.theme.themeId);
      if (!result.ok) {
        this.logger.warning(`Could not restore theme "${layout.theme.themeId}".`);
      }
    }

    const dock = core.getServices().get<DockService>(DOCK_SERVICE_ID);
    if (dock && layout.dock) {
      const result = dock.applyLayout(layout.dock.layout);
      if (!result.ok) {
        this.logger.warning('Could not restore dock layout.');
      } else {
        for (const panel of layout.dock.layout.panels) {
          if (!dock.getPanel(asDockPanelId(panel.id))) {
            dock.register({
              id: asDockPanelId(panel.id),
              owner: panel.owner,
              title: panel.title,
              ...(panel.icon ? { icon: panel.icon } : {}),
              zone: panel.zone,
              order: panel.order,
            });
          }
        }
      }
    }

    this.logger.info('Layout state restored from persistence.');
    return layout;
  }

  /** Persist the entire layout bundle in one call. */
  public save(layout: PersistedLayout): void {
    this.bucket.set('current', layout);
  }

  public clear(): void {
    this.bucket.remove('current');
  }
}

/**
 * Snapshot helper — pull a `PersistedLayout` from the running
 * subsystems. Plugins may call this from their own persistence
 * coordinators.
 */
export function snapshotLayout(args: {
  themes: ThemeManager | undefined;
  dock: DockService | undefined;
  sidebar?: { collapsed: boolean };
  workspace?: PersistedWorkspace;
}): PersistedLayout {
  const result: PersistedLayout = {};
  if (args.themes) {
    const active = args.themes.getActiveId();
    if (active) {
      result.theme = { themeId: active };
    }
  }
  if (args.dock) {
    result.dock = { layout: args.dock.layout() };
  }
  if (args.sidebar) {
    result.sidebar = { collapsed: args.sidebar.collapsed };
  }
  if (args.workspace) {
    result.workspace = args.workspace;
  }
  return result;
}

export { asThemeId };
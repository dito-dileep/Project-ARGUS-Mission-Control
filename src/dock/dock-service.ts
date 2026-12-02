/**
 * DockService — generic docking architecture.
 *
 * The service owns:
 * - a panel registry keyed by `DockPanelId`
 * - a per-zone layout record (visibility + size + active panel)
 * - a snapshot store that powers the React renderer
 *
 * The service does NOT know about specific modules. Panels are
 * `DockPanelRecord`s; the renderer consumes them and lets the
 * registered owner supply content through its own registry.
 *
 * Zones: left, right, bottom, center, floating. The center zone is
 * the viewport; the other three are docks; floating windows live in
 * the WindowManager's stack.
 */

import { asEventName } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import { Store } from '../core/state/store';
import type { Store as StoreType } from '../core/state/store';
import { asDockPanelId } from './types';
import type {
  DockDescriptor,
  DockEventMap,
  DockLayout,
  DockListener,
  DockOperationResult,
  DockPanelFilter,
  DockPanelId,
  DockPanelRecord,
  DockService,
  DockServiceOptions,
  DockZone,
  ZoneLayout,
  ZoneSize,
  ZoneVisibility,
} from './types';

const DEFAULT_ZONE_SIZES: Record<DockZone, ZoneSize> = {
  left: { mode: 'px', value: 260 },
  right: { mode: 'px', value: 280 },
  bottom: { mode: 'px', value: 200 },
  center: { mode: 'auto', value: 0 },
  floating: { mode: 'auto', value: 0 },
};

const DEFAULT_COLLAPSED: ReadonlySet<DockZone> = new Set(['left', 'bottom']);

function defaultLayout(): DockLayout {
  const zones: ZoneLayout[] = (['left', 'right', 'bottom', 'center'] as DockZone[]).map(
    (zone) => ({
      zone,
      visibility: DEFAULT_COLLAPSED.has(zone) ? 'collapsed' : 'visible',
      size: DEFAULT_ZONE_SIZES[zone],
    }),
  );
  return {
    zones,
    panels: [],
    updatedAt: Date.now(),
  };
}

export class DockServiceImpl implements DockService {
  private readonly bus: EventBus<DockEventMap>;
  private readonly logger: Logger;
  private readonly panelRegistry = new Map<DockPanelId, DockPanelRecord>();
  private readonly listeners = new Set<DockListener>();
  private layoutState: DockLayout;
  private readonly store: StoreType<DockLayout>;

  public constructor(options: DockServiceOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.layoutState = options.initialLayout ?? defaultLayout();
    this.store = new Store<DockLayout>(this.layoutState);
  }

  // --------------------------------------------------------------------------
  // Panel registry
  // --------------------------------------------------------------------------

  public register(descriptor: DockDescriptor): DockOperationResult<DockPanelRecord> {
    if (this.panelRegistry.has(descriptor.id)) {
      return { ok: false, error: { kind: 'panel-already-registered', id: descriptor.id } };
    }
    const record: DockPanelRecord = {
      ...descriptor,
      order: descriptor.order ?? this.panelRegistry.size,
      active: true,
      registeredAt: Date.now(),
    };
    this.panelRegistry.set(record.id, record);
    this.publish('dock:panel-registered', record);
    this.logger.debug(`Dock panel registered: ${record.id} (${record.title}).`);
    return { ok: true, value: record };
  }

  public unregister(id: DockPanelId): DockOperationResult<DockPanelRecord> {
    const record = this.panelRegistry.get(id);
    if (!record) {
      return { ok: false, error: { kind: 'panel-not-found', id } };
    }
    this.panelRegistry.delete(id);
    // If the panel was the active one in its zone, clear it.
    const next = this.layoutState.zones.map((zone) =>
      zone.activePanelId === id ? { ...zone, activePanelId: undefined } : zone,
    );
    this.layoutState = { ...this.layoutState, zones: next, updatedAt: Date.now() };
    this.publish('dock:panel-unregistered', record);
    return { ok: true, value: record };
  }

  // --------------------------------------------------------------------------
  // Zone management
  // --------------------------------------------------------------------------

  public setZoneVisibility(
    zone: DockZone,
    visibility: ZoneVisibility,
  ): DockOperationResult<ZoneLayout> {
    const next = this.layoutState.zones.map((entry) =>
      entry.zone === zone ? { ...entry, visibility } : entry,
    );
    this.layoutState = { ...this.layoutState, zones: next, updatedAt: Date.now() };
    const updated = this.layoutState.zones.find((entry) => entry.zone === zone);
    this.publish('dock:zone-visibility-changed', updated!);
    return { ok: true, value: updated! };
  }

  public setZoneSize(zone: DockZone, size: ZoneSize): DockOperationResult<ZoneLayout> {
    const next = this.layoutState.zones.map((entry) =>
      entry.zone === zone ? { ...entry, size } : entry,
    );
    this.layoutState = { ...this.layoutState, zones: next, updatedAt: Date.now() };
    const updated = this.layoutState.zones.find((entry) => entry.zone === zone);
    this.publish('dock:zone-size-changed', updated!);
    return { ok: true, value: updated! };
  }

  public setActivePanel(
    zone: DockZone,
    panelId: DockPanelId,
  ): DockOperationResult<DockPanelRecord> {
    const panel = this.panelRegistry.get(panelId);
    if (!panel || panel.zone !== zone) {
      return { ok: false, error: { kind: 'panel-not-found', id: panelId } };
    }
    const next = this.layoutState.zones.map((entry) =>
      entry.zone === zone ? { ...entry, activePanelId: panelId } : entry,
    );
    this.layoutState = { ...this.layoutState, zones: next, updatedAt: Date.now() };
    this.publish('dock:active-panel-changed', zone, panel);
    return { ok: true, value: panel };
  }

  public setPanelActive(panelId: DockPanelId, active: boolean): DockOperationResult<DockPanelRecord> {
    const panel = this.panelRegistry.get(panelId);
    if (!panel) {
      return { ok: false, error: { kind: 'panel-not-found', id: panelId } };
    }
    const updated: DockPanelRecord = { ...panel, active };
    this.panelRegistry.set(panelId, updated);
    this.publish('dock:panel-registered', updated);
    return { ok: true, value: updated };
  }

  public movePanel(panelId: DockPanelId, zone: DockZone): DockOperationResult<DockPanelRecord> {
    const panel = this.panelRegistry.get(panelId);
    if (!panel) {
      return { ok: false, error: { kind: 'panel-not-found', id: panelId } };
    }
    const updated: DockPanelRecord = { ...panel, zone };
    this.panelRegistry.set(panelId, updated);
    this.publish('dock:panel-registered', updated);
    return { ok: true, value: updated };
  }

  // --------------------------------------------------------------------------
  // Discovery
  // --------------------------------------------------------------------------

  public layout(): DockLayout {
    return this.layoutState;
  }

  public panels(filter?: DockPanelFilter): ReadonlyArray<DockPanelRecord> {
    const all = Array.from(this.panelRegistry.values());
    if (!filter) return all.sort((a, b) => a.order - b.order);
    return all
      .filter((panel) => {
        if (filter.zone && panel.zone !== filter.zone) return false;
        if (filter.owner && panel.owner !== filter.owner) return false;
        if (filter.active !== undefined && panel.active !== filter.active) return false;
        return true;
      })
      .sort((a, b) => a.order - b.order);
  }

  public getPanel(id: DockPanelId): DockPanelRecord | undefined {
    return this.panelRegistry.get(id);
  }

  public zoneLayout(zone: DockZone): ZoneLayout | undefined {
    return this.layoutState.zones.find((entry) => entry.zone === zone);
  }

  public applyLayout(layout: DockLayout): DockOperationResult<DockLayout> {
    this.layoutState = { ...layout, updatedAt: Date.now() };
    this.publish('dock:layout-changed', this.layoutState);
    return { ok: true, value: this.layoutState };
  }

  // --------------------------------------------------------------------------
  // Subscriptions
  // --------------------------------------------------------------------------

  public subscribe(listener: DockListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Return the reactive store powering the dock snapshot. */
  public getStore(): StoreType<DockLayout> {
    return this.store;
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private publish<K extends keyof DockEventMap & string>(
    name: K,
    ...args: DockEventMap[K]
  ): void {
    const snapshot: DockLayout = {
      ...this.layoutState,
      panels: this.panels(),
    };
    this.store.set(snapshot);
    this.bus.publish(asEventName(name), ...args);
    this.bus.publish(asEventName('dock:layout-changed'), snapshot);
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(snapshot);
      } catch {
        /* swallow */
      }
    }
  }
}

export function createDockService(options: DockServiceOptions): DockServiceImpl {
  return new DockServiceImpl(options);
}

export { asDockPanelId };
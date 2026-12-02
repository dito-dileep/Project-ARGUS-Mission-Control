/**
 * Dock subsystem — public types.
 *
 * The dock architecture is the central layout surface of ARGUS.
 * It owns four logical zones — Left, Right, Bottom, Center — plus
 * a Floating surface for undocked panels. Each zone hosts one or
 * more `DockPanel`s.
 *
 * Panels declare their preferred zone via `DockDescriptor.zone`.
 * The dock service is responsible for:
 * - registering and unregistering panels
 * - resolving focus and visibility across zones
 * - publishing lifecycle events on the bus
 * - persisting layout via the persistence plugin (Phase 5)
 */

import type { EventName } from '../core/ids';
import type { PluginId } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';

/** Stable identifier for a dock panel. */
export type DockPanelId = string & { readonly __brand: 'DockPanelId' };

/** Cast a plain string into a `DockPanelId`. */
export function asDockPanelId(value: string): DockPanelId {
  return value as DockPanelId;
}

/**
 * Logical dock zone. The renderer maps each zone to a fixed grid area;
 * `floating` windows are drawn by the WindowRenderer above the dock.
 */
export type DockZone = 'left' | 'right' | 'bottom' | 'center' | 'floating';

/** Layout visibility for a zone. `collapsed` keeps the zone in the grid but hidden. */
export type ZoneVisibility = 'visible' | 'collapsed';

/** Size descriptor for a zone. `auto` is reserved for future use. */
export interface ZoneSize {
  readonly mode: 'px' | 'pct' | 'auto';
  readonly value: number;
}

/** Per-zone layout record. */
export interface ZoneLayout {
  readonly zone: DockZone;
  readonly visibility: ZoneVisibility;
  readonly size: ZoneSize;
  /** When set, the active tab id (for stacked panels). */
  readonly activePanelId?: DockPanelId;
}

/** Panel descriptor registered by a plugin. */
export interface DockDescriptor {
  readonly id: DockPanelId;
  readonly owner: PluginId | 'argus.shell';
  readonly zone: DockZone;
  readonly title: string;
  readonly icon?: string;
  /** Initial order within the zone. Lower = drawn first. */
  readonly order?: number;
  /** Optional default bounds when the panel is dragged into floating. */
  readonly defaultFloatingBounds?: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
}

/** Runtime record. */
export interface DockPanelRecord extends DockDescriptor {
  readonly active: boolean;
  readonly order: number;
  readonly registeredAt: number;
}

/** Layout snapshot — every zone plus the floating window list. */
export interface DockLayout {
  readonly zones: ReadonlyArray<ZoneLayout>;
  readonly panels: ReadonlyArray<DockPanelRecord>;
  readonly updatedAt: number;
}

/** Filter used to query panels. */
export interface DockPanelFilter {
  readonly zone?: DockZone;
  readonly owner?: PluginId | 'argus.shell';
  readonly active?: boolean;
}

/** Operation result. */
export type DockOperationResult<T = void> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: DockError };

/** Categorised failure modes. */
export type DockError =
  | { readonly kind: 'panel-not-found'; readonly id: DockPanelId }
  | { readonly kind: 'panel-already-registered'; readonly id: DockPanelId }
  | { readonly kind: 'unknown-zone'; readonly zone: DockZone }
  | { readonly kind: 'no-active-panel' };

/** Listener invoked on every dock mutation. */
export type DockListener = (layout: DockLayout) => void;

/** Public service surface. */
export interface DockService {
  register(descriptor: DockDescriptor): DockOperationResult<DockPanelRecord>;
  unregister(id: DockPanelId): DockOperationResult<DockPanelRecord>;
  setZoneVisibility(zone: DockZone, visibility: ZoneVisibility): DockOperationResult<ZoneLayout>;
  setZoneSize(zone: DockZone, size: ZoneSize): DockOperationResult<ZoneLayout>;
  setActivePanel(zone: DockZone, panelId: DockPanelId): DockOperationResult<DockPanelRecord>;
  setPanelActive(panelId: DockPanelId, active: boolean): DockOperationResult<DockPanelRecord>;
  movePanel(panelId: DockPanelId, zone: DockZone): DockOperationResult<DockPanelRecord>;
  layout(): DockLayout;
  panels(filter?: DockPanelFilter): ReadonlyArray<DockPanelRecord>;
  getPanel(id: DockPanelId): DockPanelRecord | undefined;
  zoneLayout(zone: DockZone): ZoneLayout | undefined;
  subscribe(listener: DockListener): () => void;
  /** Replace the entire layout — used by the persistence layer. */
  applyLayout(layout: DockLayout): DockOperationResult<DockLayout>;
}

/** Construction options. */
export interface DockServiceOptions {
  readonly bus: EventBus<DockEventMap>;
  readonly logger: Logger;
  /** Initial layout — defaults to all zones visible at default sizes. */
  readonly initialLayout?: DockLayout;
}

/**
 * Map of dock events emitted on the bus.
 */
export interface DockEventMap extends Record<string, unknown[]> {
  'dock:panel-registered': [DockPanelRecord];
  'dock:panel-unregistered': [DockPanelRecord];
  'dock:zone-visibility-changed': [ZoneLayout];
  'dock:zone-size-changed': [ZoneLayout];
  'dock:active-panel-changed': [DockZone, DockPanelRecord | undefined];
  'dock:layout-changed': [DockLayout];
}

export type DockBus = Pick<EventBus<DockEventMap>, 'publish' | 'subscribe'>;
export type DockEventName = EventName;
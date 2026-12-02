/**
 * Status subsystem — public types.
 *
 * The status framework aggregates health and metrics from every
 * registered subsystem and exposes a single coherent status bar.
 * Plugins publish `StatusChannel` values via the bus; the bar reads
 * the snapshot.
 */

import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import type { PluginId } from '../core/ids';

/** Stable identifier for a status channel. */
export type StatusChannelId = string & { readonly __brand: 'StatusChannelId' };

/** Cast a plain string into a `StatusChannelId`. */
export function asStatusChannelId(value: string): StatusChannelId {
  return value as StatusChannelId;
}

/** Coarse status level. Mirrors `HealthStatus`. */
export type StatusLevel = 'ok' | 'info' | 'warn' | 'error' | 'idle';

/**
 * Channel visibility — `permanent` channels always show, `transient`
 * channels fade in only when they have a value.
 */
export type ChannelVisibility = 'permanent' | 'transient';

/** Layout slot in the status bar. */
export type StatusSlot = 'left' | 'center' | 'right';

/** Single value contributed by a subsystem. */
export interface StatusChannel {
  readonly id: StatusChannelId;
  readonly owner: PluginId | 'argus.shell';
  readonly label: string;
  readonly value: string;
  readonly level: StatusLevel;
  readonly visibility: ChannelVisibility;
  readonly slot: StatusSlot;
  readonly order: number;
  /** Optional tooltip. */
  readonly hint?: string;
  /** Optional click handler id — resolved by the registry. */
  readonly commandId?: string;
  readonly updatedAt: number;
}

/** Snapshot used by the renderer. */
export interface StatusSnapshot {
  readonly channels: ReadonlyArray<StatusChannel>;
  readonly updatedAt: number;
  readonly aggregateLevel: StatusLevel;
}

/** Filter used to query channels. */
export interface StatusFilter {
  readonly slot?: StatusSlot;
  readonly owner?: PluginId | 'argus.shell';
  readonly level?: StatusLevel;
}

/** Public service surface. */
export interface StatusService {
  publish(channel: StatusChannelInput): StatusChannel;
  clear(id: StatusChannelId): boolean;
  clearByOwner(owner: PluginId | 'argus.shell'): number;
  list(filter?: StatusFilter): ReadonlyArray<StatusChannel>;
  snapshot(): StatusSnapshot;
  subscribe(listener: StatusListener): () => void;
}

export interface StatusChannelInput {
  readonly id?: StatusChannelId;
  readonly owner: PluginId | 'argus.shell';
  readonly label: string;
  readonly value: string;
  readonly level?: StatusLevel;
  readonly visibility?: ChannelVisibility;
  readonly slot?: StatusSlot;
  readonly order?: number;
  readonly hint?: string;
  readonly commandId?: string;
}

export type StatusListener = (snapshot: StatusSnapshot) => void;

export interface StatusServiceOptions {
  readonly bus: EventBus<StatusEventMap>;
  readonly logger: Logger;
}

export interface StatusEventMap extends Record<string, unknown[]> {
  'status:published': [StatusChannel];
  'status:cleared': [StatusChannelId];
  'status:snapshot-changed': [StatusSnapshot];
}
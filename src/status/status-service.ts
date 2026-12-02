/**
 * StatusService — aggregated status channel registry.
 *
 * Plugins publish channels by id; the service aggregates them into a
 * single snapshot for the status bar. Channels support
 * permanent/transient visibility and left/center/right slots.
 */

import { asEventName } from '../core/ids';
import type { PluginId } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import { asStatusChannelId } from './types';
import type {
  StatusChannel,
  StatusChannelId,
  StatusChannelInput,
  StatusEventMap,
  StatusFilter,
  StatusLevel,
  StatusListener,
  StatusService,
  StatusServiceOptions,
  StatusSlot,
  StatusSnapshot,
} from './types';

const LEVEL_RANK: Record<StatusLevel, number> = {
  ok: 0,
  info: 1,
  idle: 0,
  warn: 2,
  error: 3,
};

const WORST_LEVEL: StatusLevel[] = ['error', 'warn', 'info', 'ok', 'idle'];

function worstOf(levels: ReadonlyArray<StatusLevel>): StatusLevel {
  let worst: StatusLevel = 'ok';
  for (const level of levels) {
    if (LEVEL_RANK[level] > LEVEL_RANK[worst]) worst = level;
  }
  return worst;
}

export class StatusServiceImpl implements StatusService {
  private readonly bus: EventBus<StatusEventMap>;
  private readonly logger: Logger;
  private readonly channels = new Map<StatusChannelId, StatusChannel>();
  private readonly listeners = new Set<StatusListener>();
  private currentSnapshot: StatusSnapshot;

  public constructor(options: StatusServiceOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.currentSnapshot = {
      channels: [],
      updatedAt: Date.now(),
      aggregateLevel: 'ok',
    };
    this.publishCoreChannel();
    this.notifySnapshot();
    this.logger.debug('Status service installed.');
  }

  public publish(channel: StatusChannelInput): StatusChannel {
    const id = channel.id ?? this.nextId(channel);
    const slot: StatusSlot = channel.slot ?? 'left';
    const visibility = channel.visibility ?? 'permanent';
    const level: StatusLevel = channel.level ?? 'info';
    const order = channel.order ?? this.channels.size;

    const record: StatusChannel = {
      id,
      owner: channel.owner,
      label: channel.label,
      value: channel.value,
      level,
      visibility,
      slot,
      order,
      ...(channel.hint ? { hint: channel.hint } : {}),
      ...(channel.commandId ? { commandId: channel.commandId } : {}),
      updatedAt: Date.now(),
    };
    this.channels.set(id, record);
    this.bus.publish(asEventName('status:published'), record);
    this.notifySnapshot();
    return record;
  }

  public clear(id: StatusChannelId): boolean {
    if (!this.channels.delete(id)) return false;
    this.bus.publish(asEventName('status:cleared'), id);
    this.notifySnapshot();
    return true;
  }

  public clearByOwner(owner: PluginId | 'argus.shell'): number {
    let count = 0;
    for (const [id, channel] of Array.from(this.channels.entries())) {
      if (channel.owner === owner) {
        this.channels.delete(id);
        this.bus.publish(asEventName('status:cleared'), id);
        count += 1;
      }
    }
    if (count > 0) this.notifySnapshot();
    return count;
  }

  public list(filter?: StatusFilter): ReadonlyArray<StatusChannel> {
    const all = Array.from(this.channels.values()).sort((a, b) => a.order - b.order);
    if (!filter) return all;
    return all.filter((channel) => {
      if (filter.slot && channel.slot !== filter.slot) return false;
      if (filter.owner && channel.owner !== filter.owner) return false;
      if (filter.level && channel.level !== filter.level) return false;
      return true;
    });
  }

  public snapshot(): StatusSnapshot {
    return this.currentSnapshot;
  }

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private nextId(channel: StatusChannelInput): StatusChannelId {
    const seed = `${channel.owner}:${channel.label}`;
    return asStatusChannelId(`status:${seed}`);
  }

  private aggregateLevel(): StatusLevel {
    const levels = Array.from(this.channels.values()).map((c) => c.level);
    if (levels.length === 0) return 'ok';
    return worstOf(levels);
  }

  private notifySnapshot(): void {
    this.currentSnapshot = {
      channels: this.list(),
      updatedAt: Date.now(),
      aggregateLevel: this.aggregateLevel(),
    };
    this.bus.publish(asEventName('status:snapshot-changed'), this.currentSnapshot);
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(this.currentSnapshot);
      } catch {
        /* swallow */
      }
    }
  }

  private publishCoreChannel(): void {
    this.channels.set(asStatusChannelId('status:core'), {
      id: asStatusChannelId('status:core'),
      owner: 'argus.shell',
      label: 'Core',
      value: 'Nominal',
      level: 'ok',
      visibility: 'permanent',
      slot: 'left',
      order: -1,
      updatedAt: Date.now(),
    });
    void WORST_LEVEL;
  }
}

export function createStatusService(options: StatusServiceOptions): StatusServiceImpl {
  return new StatusServiceImpl(options);
}
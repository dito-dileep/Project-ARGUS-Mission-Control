/**
 * Object Selection — tracks the currently selected object(s).
 * Renderer-independent; publishes selection events on the bus.
 */

import { asEventName } from '../ids';
import type { EventBus } from '../event-bus';
import type { Logger } from '../logger';
import type { ArgusObjectId } from './types';

export class ObjectSelectionService {
  private selectedId: ArgusObjectId | null = null;
  private readonly bus: EventBus;
  private readonly logger?: Logger;
  private readonly listeners = new Set<(id: ArgusObjectId | null) => void>();

  public constructor(bus: EventBus, logger?: Logger) {
    this.bus = bus;
    this.logger = logger;
  }

  public getSelected(): ArgusObjectId | null {
    return this.selectedId;
  }

  public select(id: ArgusObjectId | null): void {
    if (this.selectedId === id) return;
    this.selectedId = id;
    this.logger?.debug(`Object selected: ${id ?? 'none'}`);
    this.bus.publish(
      asEventName('object:selected'),
      { objectId: id, timestamp: Date.now() },
    );
    for (const listener of Array.from(this.listeners)) {
      try { listener(id); } catch { /* swallow */ }
    }
  }

  public clear(): void {
    this.select(null);
  }

  public isSelected(id: ArgusObjectId): boolean {
    return this.selectedId === id;
  }

  public subscribe(listener: (id: ArgusObjectId | null) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
}

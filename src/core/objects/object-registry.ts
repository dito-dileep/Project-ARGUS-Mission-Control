/**
 * Object Registry — central store for all ArgusObject instances.
 * Renderer-independent lifecycle management with EventBus integration.
 */

import { asEventName } from '../ids';
import type { EventBus } from '../event-bus';
import type { Logger } from '../logger';
import { objectFactory } from './object-factory';
import { SpatialIndex } from './spatial-index';
import { queryObjects } from './object-queries';
import type { ObjectQueryFilter } from './object-queries';
import type {
  ArgusObject,
  ArgusObjectId,
  ArgusObjectInput,
  ArgusObjectPatch,
  ObjectLifecycleState,
} from './types';
import { asObjectId } from './types';

export class ObjectRegistry {
  private readonly objects = new Map<ArgusObjectId, ArgusObject>();
  private readonly spatial = new SpatialIndex();
  private readonly bus: EventBus;
  private readonly logger?: Logger;

  public constructor(bus: EventBus, logger?: Logger) {
    this.bus = bus;
    this.logger = logger;
  }

  public create(input: ArgusObjectInput): ArgusObject {
    const object = objectFactory.create(input);
    this.objects.set(object.id, object);
    this.spatial.insert(object.id, object.position);
    this.bus.publish(asEventName('object:created'), { object, timestamp: Date.now() });
    this.logger?.debug(`Object created: ${object.id} (${object.type})`);
    return object;
  }

  public get(id: ArgusObjectId): ArgusObject | undefined {
    return this.objects.get(id);
  }

  public list(filter?: ObjectQueryFilter): ReadonlyArray<ArgusObject> {
    return queryObjects(Array.from(this.objects.values()), filter);
  }

  public count(filter?: ObjectQueryFilter): number {
    return this.list(filter).length;
  }

  public update(id: ArgusObjectId, patch: ArgusObjectPatch): ArgusObject | undefined {
    const current = this.objects.get(id);
    if (!current) return undefined;

    const next: ArgusObject = {
      ...current,
      ...patch,
      metadata: patch.metadata ? { ...current.metadata, ...patch.metadata } : current.metadata,
      updatedAt: Date.now(),
    };

    this.objects.set(id, next);
    if (patch.position) this.spatial.update(id, next.position);

    this.bus.publish(asEventName('object:updated'), {
      object: next,
      previous: current,
      timestamp: Date.now(),
    });

    if (patch.lifecycle && patch.lifecycle !== current.lifecycle) {
      this.bus.publish(asEventName('object:lifecycle-changed'), {
        object: next,
        previous: current.lifecycle,
        timestamp: Date.now(),
      });
    }

    if (patch.visible !== undefined && patch.visible !== current.visible) {
      this.bus.publish(asEventName('object:visibility-changed'), {
        objectId: id,
        visible: next.visible,
        timestamp: Date.now(),
      });
    }

    return next;
  }

  public remove(id: ArgusObjectId): ArgusObject | undefined {
    const object = this.objects.get(id);
    if (!object) return undefined;
    this.objects.delete(id);
    this.spatial.remove(id);
    this.bus.publish(asEventName('object:removed'), { objectId: id, timestamp: Date.now() });
    this.logger?.debug(`Object removed: ${id}`);
    return object;
  }

  public setLifecycle(id: ArgusObjectId, lifecycle: ObjectLifecycleState): ArgusObject | undefined {
    return this.update(id, { lifecycle });
  }

  public setVisible(id: ArgusObjectId, visible: boolean): ArgusObject | undefined {
    return this.update(id, { visible });
  }

  public setSelected(id: ArgusObjectId, selected: boolean): ArgusObject | undefined {
    return this.update(id, { selected });
  }

  public search(query: string): ReadonlyArray<ArgusObject> {
    return this.list({ search: query });
  }

  public querySpatial(
    minLat: number,
    maxLat: number,
    minLon: number,
    maxLon: number,
  ): ReadonlyArray<ArgusObject> {
    return this.spatial
      .queryBounds(minLat, maxLat, minLon, maxLon)
      .map((id) => this.objects.get(id))
      .filter((obj): obj is ArgusObject => obj !== undefined);
  }

  public queryNearest(
    latitude: number,
    longitude: number,
    limit = 10,
  ): ReadonlyArray<ArgusObject> {
    return this.spatial
      .queryNearest({ latitude, longitude, altitudeMeters: 0 }, limit)
      .map((id) => this.objects.get(id))
      .filter((obj): obj is ArgusObject => obj !== undefined);
  }

  public clear(): void {
    for (const id of Array.from(this.objects.keys())) {
      this.remove(id);
    }
    this.spatial.clear();
  }

  /** Resolve by string id (convenience for commands). */
  public resolve(id: string): ArgusObject | undefined {
    return this.get(asObjectId(id));
  }
}

export type ObjectManagerService = ObjectRegistry;

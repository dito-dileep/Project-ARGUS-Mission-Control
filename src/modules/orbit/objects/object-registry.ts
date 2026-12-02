import { asEventName } from '../../../core/ids';
import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import type { SpaceObjectId } from '../types/ids';
import type { SpaceObject, SpaceObjectBuilder, SpaceObjectLifecycleState, SpaceObjectStatus } from '../types/space-object';
import { createSpaceObject } from '../types/space-object';

export class ObjectRegistry {
  private readonly objects = new Map<SpaceObjectId, SpaceObject>();
  private readonly bus: EventBus;
  private readonly logger?: Logger;

  public constructor(bus: EventBus, logger?: Logger) {
    this.bus = bus;
    this.logger = logger;
  }

  public register(input: SpaceObject | SpaceObjectBuilder): SpaceObject {
    const object = this.normalize(input);
    const previous = this.objects.get(object.id);
    this.objects.set(object.id, object);

    if (previous) {
      this.bus.publish(
        asEventName('orbit:object:updated'),
        {
          kind: 'orbit:object:updated',
          objectId: object.id,
          changes: object,
          oldState: previous,
          timestamp: Date.now(),
        } as never,
      );
    } else {
      this.bus.publish(
        asEventName('orbit:object:created'),
        {
          kind: 'orbit:object:created',
          object,
          timestamp: Date.now(),
        } as never,
      );
    }

    this.logger?.debug(`Registered orbital object "${object.id}".`);
    return object;
  }

  public remove(id: SpaceObjectId): SpaceObject | undefined {
    const object = this.objects.get(id);
    if (!object) return undefined;

    this.objects.delete(id);
    this.bus.publish(
      asEventName('orbit:object:removed'),
      {
        kind: 'orbit:object:removed',
        objectId: id,
        reason: 'system',
        timestamp: Date.now(),
      } as never,
    );
    return object;
  }

  public get(id: SpaceObjectId): SpaceObject | undefined {
    return this.objects.get(id);
  }

  public list(): ReadonlyArray<SpaceObject> {
    return Array.from(this.objects.values()).sort((left, right) => left.identity.displayName.localeCompare(right.identity.displayName));
  }

  public count(): number {
    return this.objects.size;
  }

  public findByType(classification: string): ReadonlyArray<SpaceObject> {
    return this.list().filter((object) => object.classification === classification);
  }

  public findByOwner(owner: string): ReadonlyArray<SpaceObject> {
    return this.list().filter((object) => object.identity.owner === owner || object.ownership.owner === owner);
  }

  public findByTag(tag: string): ReadonlyArray<SpaceObject> {
    return this.list().filter((object) => object.identity.tags.includes(tag) || object.ownership.tags.includes(tag));
  }

  public findByStatus(status: SpaceObjectStatus): ReadonlyArray<SpaceObject> {
    return this.list().filter((object) => object.status === status);
  }

  public search(query: string): ReadonlyArray<SpaceObject> {
    const value = query.trim().toLowerCase();
    if (!value) return this.list();

    return this.list().filter((object) => {
      const haystack = [
        object.id,
        object.identity.displayName,
        object.identity.internalName,
        object.identity.owner,
        object.identity.operator ?? '',
        object.identity.mission ?? '',
        object.classification,
        ...object.identity.tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(value);
    });
  }

  public update(id: SpaceObjectId, updater: (current: SpaceObject) => SpaceObject): SpaceObject | undefined {
    const current = this.objects.get(id);
    if (!current) return undefined;

    const next = updater(current);
    this.objects.set(id, next);
    this.bus.publish(
      asEventName('orbit:object:updated'),
      {
        kind: 'orbit:object:updated',
        objectId: id,
        changes: next,
        oldState: current,
        timestamp: Date.now(),
      } as never,
    );
    return next;
  }

  public activate(id: SpaceObjectId): SpaceObject | undefined {
    return this.update(id, (current) => ({
      ...current,
      lifecycleState: 'active',
      status: current.status === 'offline' ? 'standby' : current.status,
      updatedAt: Date.now(),
    }));
  }

  public deactivate(id: SpaceObjectId): SpaceObject | undefined {
    return this.update(id, (current) => ({
      ...current,
      lifecycleState: 'inactive',
      status: current.status === 'nominal' ? 'standby' : current.status,
      updatedAt: Date.now(),
    }));
  }

  public destroy(id: SpaceObjectId): SpaceObject | undefined {
    const current = this.objects.get(id);
    if (!current) return undefined;

    const destroyed = {
      ...current,
      lifecycleState: 'destroyed' as SpaceObjectLifecycleState,
      status: 'offline' as SpaceObjectStatus,
      updatedAt: Date.now(),
    };

    this.objects.set(id, destroyed);
    this.bus.publish(
      asEventName('orbit:object:destroyed'),
      {
        kind: 'orbit:object:destroyed',
        objectId: id,
        timestamp: Date.now(),
      } as never,
    );
    return destroyed;
  }

  public clear(): void {
    this.objects.clear();
  }

  private normalize(input: SpaceObject | SpaceObjectBuilder): SpaceObject {
    if (this.isSpaceObject(input)) return input;
    return createSpaceObject(input);
  }

  private isSpaceObject(input: SpaceObject | SpaceObjectBuilder): input is SpaceObject {
    return 'identity' in input && 'spatialState' in input && 'createdAt' in input;
  }
}

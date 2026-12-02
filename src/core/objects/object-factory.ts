/**
 * Object Factory — creates normalized ArgusObject instances.
 */

import { asObjectId } from './types';
import type {
  ArgusObject,
  ArgusObjectInput,
  ObjectOrientation,
  ObjectPosition,
  ObjectVelocity,
} from './types';

const DEFAULT_POSITION: ObjectPosition = { latitude: 0, longitude: 0, altitudeMeters: 0 };
const DEFAULT_VELOCITY: ObjectVelocity = { x: 0, y: 0, z: 0 };
const DEFAULT_ORIENTATION: ObjectOrientation = [0, 0, 0, 1];

let idCounter = 0;

function generateId(type: string): string {
  idCounter += 1;
  return `argus.${type}.${Date.now()}.${idCounter}`;
}

export class ObjectFactory {
  public create(input: ArgusObjectInput): ArgusObject {
    const now = Date.now();
    const id = asObjectId(input.id ?? generateId(input.type));

    return {
      id,
      name: input.name,
      type: input.type,
      position: { ...DEFAULT_POSITION, ...input.position },
      velocity: { ...DEFAULT_VELOCITY, ...input.velocity },
      orientation: input.orientation ?? DEFAULT_ORIENTATION,
      selected: false,
      visible: input.visible ?? true,
      metadata: input.metadata ?? {},
      status: input.status ?? 'unknown',
      lifecycle: input.lifecycle ?? 'active',
      commands: input.commands ?? [],
      events: [],
      createdAt: now,
      updatedAt: now,
    };
  }

  /** Reset the internal counter (tests only). */
  public resetCounter(): void {
    idCounter = 0;
  }
}

export const objectFactory = new ObjectFactory();

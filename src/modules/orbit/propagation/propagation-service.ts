import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import type { OrbitalElements, SpaceObject, SpaceObjectBuilder } from '../types/space-object';
import { createSpaceObject } from '../types/space-object';

export interface PropagationOptions {
  readonly timestepMs: number;
  readonly referenceTimeMs?: number;
}

export interface PropagationResult {
  readonly objectId: string;
  readonly propagatedAt: number;
  readonly orbitalElements: OrbitalElements;
}

export class PropagationService {
  private readonly logger: Logger | undefined;

  public constructor(_bus: EventBus | undefined, logger: Logger | undefined) {
    this.logger = logger;
  }

  public propagateObject(object: SpaceObject, options: PropagationOptions = { timestepMs: 1000 }): PropagationResult {
    const orbitalElements = object.orbitalElements;
    if (!orbitalElements) {
      throw new Error(`Object "${object.id}" has no orbital elements to propagate.`);
    }

    const nextEpoch = orbitalElements.epoch + options.timestepMs;
    const nextElements: OrbitalElements = {
      a: orbitalElements.a,
      e: orbitalElements.e,
      i: orbitalElements.i,
      Ω: orbitalElements.Ω,
      ω: orbitalElements.ω,
      M: orbitalElements.M + 0.01 * (options.timestepMs / 1000),
      epoch: nextEpoch,
    };

    this.logger?.debug(`Propagated object "${object.id}" to ${nextEpoch}.`);
    return {
      objectId: object.id,
      propagatedAt: nextEpoch,
      orbitalElements: nextElements,
    };
  }

  public createPropagatedObject(builder: SpaceObjectBuilder, options: PropagationOptions = { timestepMs: 1000 }): SpaceObject {
    const base = createSpaceObject(builder);
    const result = this.propagateObject(base, options);
    return {
      ...base,
      orbitalElements: result.orbitalElements,
      spatialState: {
        ...base.spatialState,
        simulationTime: result.propagatedAt,
      },
      updatedAt: result.propagatedAt,
    };
  }
}

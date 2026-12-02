import { asCommandId } from '../../../core/ids';
import type { CommandRegistry } from '../../../core/command';
import type { ServiceRegistry } from '../../../core/plugin';
import { err, ok } from '../../../core/types';
import type { SpaceObjectBuilder, SpaceObjectClassification } from '../types/space-object';
import { SPACE_OBJECT_CLASSIFICATIONS } from '../types/space-object';
import { ORBIT_SERVICE_ID } from '../configuration/defaults';
import { REFERENCE_FRAMES, PROPAGATORS } from '../types/ids';
import type { ObjectRegistry } from '../objects/object-registry';
import type { SpaceObjectId } from '../types/ids';

interface OrbitCommandRegistrar {
  readonly commands: CommandRegistry;
  readonly services: ServiceRegistry;
}

export function registerOrbitCommands(registrar: OrbitCommandRegistrar): () => void {
  const getRegistry = (): ObjectRegistry | undefined => registrar.services.get<ObjectRegistry>(ORBIT_SERVICE_ID);
  const unsubs: Array<() => void> = [];

  const createBuilder = (input?: unknown): SpaceObjectBuilder => {
    const data = (input as Partial<SpaceObjectBuilder> | undefined) ?? {};
    const name = typeof data.identity?.displayName === 'string' && data.identity.displayName.length > 0
      ? data.identity.displayName
      : 'Orbit Object';
    const owner = typeof data.identity?.owner === 'string' && data.identity.owner.length > 0
      ? data.identity.owner
      : 'ARGUS';

    return {
      id: `argus.orbit.object.${Date.now()}` as SpaceObjectId,
      classification: (data.classification as SpaceObjectClassification | undefined) ?? SPACE_OBJECT_CLASSIFICATIONS.UNKNOWN_OBJECT,
      identity: {
        displayName: name,
        internalName: data.identity?.internalName ?? name.toLowerCase().replace(/\s+/g, '-'),
        owner,
        operator: data.identity?.operator,
        country: data.identity?.country,
        mission: data.identity?.mission,
        description: data.identity?.description,
        tags: data.identity?.tags ?? [],
        version: data.identity?.version ?? '1.0.0',
      },
      spatialState: data.spatialState ?? {
        position: { x: 0, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
        orientation: { roll: 0, pitch: 0, yaw: 0 },
        referenceFrame: REFERENCE_FRAMES.ECI,
        simulationTime: Date.now(),
      },
      lifecycleState: data.lifecycleState ?? 'ready',
      status: data.status ?? 'nominal',
      referenceFrame: data.referenceFrame ?? REFERENCE_FRAMES.ECI,
      orbitalElements: data.orbitalElements,
      stateVector: data.stateVector,
      propagatorId: data.propagatorId ?? PROPAGATORS.CIRCULAR,
      health: data.health,
      ownership: data.ownership,
      visualMetadata: data.visualMetadata,
      telemetrySubscriptions: data.telemetrySubscriptions,
      metadata: data.metadata,
    };
  };

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.orbit.object.create'),
    metadata: {
      title: 'Create Orbit Object',
      description: 'Create a new space object entry in the orbit registry.',
      category: 'Orbit',
      tags: ['orbit', 'object', 'create'],
    },
    execute: async (args: unknown[]) => {
      const registry = getRegistry();
      if (!registry) return err({ kind: 'no-registry', message: 'Orbit registry service is unavailable.' });
      const object = registry.register(createBuilder(args[0]));
      return ok(object);
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.orbit.object.delete'),
    metadata: {
      title: 'Delete Orbit Object',
      description: 'Remove a space object from the orbit registry.',
      category: 'Orbit',
      tags: ['orbit', 'object', 'delete'],
    },
    execute: async (args: unknown[]) => {
      const registry = getRegistry();
      if (!registry) return err({ kind: 'no-registry', message: 'Orbit registry service is unavailable.' });
      const id = typeof args[0] === 'string' ? args[0] : undefined;
      if (!id) return err({ kind: 'invalid-argument', message: 'An object id is required.' });
      const removed = registry.remove(id as never);
      return removed ? ok(removed) : err({ kind: 'not-found', message: `Object "${id}" was not found.` });
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.orbit.object.activate'),
    metadata: {
      title: 'Activate Orbit Object',
      description: 'Transition a space object to the active lifecycle state.',
      category: 'Orbit',
      tags: ['orbit', 'object', 'activate'],
    },
    execute: async (args: unknown[]) => {
      const registry = getRegistry();
      if (!registry) return err({ kind: 'no-registry', message: 'Orbit registry service is unavailable.' });
      const id = typeof args[0] === 'string' ? args[0] : undefined;
      if (!id) return err({ kind: 'invalid-argument', message: 'An object id is required.' });
      const object = registry.activate(id as never);
      return object ? ok(object) : err({ kind: 'not-found', message: `Object "${id}" was not found.` });
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.orbit.object.deactivate'),
    metadata: {
      title: 'Deactivate Orbit Object',
      description: 'Transition a space object to the inactive lifecycle state.',
      category: 'Orbit',
      tags: ['orbit', 'object', 'deactivate'],
    },
    execute: async (args: unknown[]) => {
      const registry = getRegistry();
      if (!registry) return err({ kind: 'no-registry', message: 'Orbit registry service is unavailable.' });
      const id = typeof args[0] === 'string' ? args[0] : undefined;
      if (!id) return err({ kind: 'invalid-argument', message: 'An object id is required.' });
      const object = registry.deactivate(id as never);
      return object ? ok(object) : err({ kind: 'not-found', message: `Object "${id}" was not found.` });
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.orbit.object.list'),
    metadata: {
      title: 'List Orbit Objects',
      description: 'Return every registered space object in the orbit registry.',
      category: 'Orbit',
      tags: ['orbit', 'object', 'list'],
    },
    execute: async () => ok(getRegistry()?.list() ?? []),
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.orbit.object.inspect'),
    metadata: {
      title: 'Inspect Orbit Object',
      description: 'Inspect a specific registered space object.',
      category: 'Orbit',
      tags: ['orbit', 'object', 'inspect'],
    },
    execute: async (args: unknown[]) => {
      const registry = getRegistry();
      if (!registry) return err({ kind: 'no-registry', message: 'Orbit registry service is unavailable.' });
      const id = typeof args[0] === 'string' ? args[0] : undefined;
      if (!id) return err({ kind: 'invalid-argument', message: 'An object id is required.' });
      const object = registry.get(id as never);
      return object ? ok(object) : err({ kind: 'not-found', message: `Object "${id}" was not found.` });
    },
  } as never));

  return () => {
    for (const off of unsubs) off();
  };
}

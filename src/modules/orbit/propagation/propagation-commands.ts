import { asCommandId } from '../../../core/ids';
import type { CommandRegistry } from '../../../core/command';
import type { ServiceRegistry } from '../../../core/plugin';
import { err, ok } from '../../../core/types';
import type { PropagationManager } from './propagation-manager';
import type { PropagatorId } from '../types/ids';

interface PropagationCommandRegistrar {
  readonly commands: CommandRegistry;
  readonly services: ServiceRegistry;
}

export function registerPropagationCommands(registrar: PropagationCommandRegistrar): () => void {
  const getManager = (): PropagationManager | undefined => registrar.services.get<PropagationManager>('argus.orbit.propagation-manager');
  const unsubs: Array<() => void> = [];

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.propagation.register'),
    metadata: {
      title: 'Register Propagator',
      description: 'Register a new propagator with the propagation manager.',
      category: 'Propagation',
      tags: ['propagation', 'register'],
    },
    execute: async (args: unknown[]) => {
      const manager = getManager();
      if (!manager) return err({ kind: 'no-engine', message: 'Propagation manager is unavailable.' });
      const propagator = args[0] as { id: PropagatorId; name: string; version: string; metadata: unknown; initialize?: unknown; propagate?: unknown; predict?: unknown; reset?: unknown; dispose?: unknown; supports?: unknown; health?: unknown } | undefined;
      if (!propagator?.id) return err({ kind: 'invalid-argument', message: 'A propagator definition is required.' });
      manager.register(propagator as never);
      return ok({ id: propagator.id, name: propagator.name });
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.propagation.unregister'),
    metadata: {
      title: 'Unregister Propagator',
      description: 'Remove a propagator from the propagation manager.',
      category: 'Propagation',
      tags: ['propagation', 'unregister'],
    },
    execute: async (args: unknown[]) => {
      const manager = getManager();
      if (!manager) return err({ kind: 'no-engine', message: 'Propagation manager is unavailable.' });
      const id = typeof args[0] === 'string' ? args[0] as PropagatorId : undefined;
      if (!id) return err({ kind: 'invalid-argument', message: 'A propagator id is required.' });
      const removed = manager.unregister(id);
      return removed ? ok({ id }) : err({ kind: 'not-found', message: `Propagator "${id}" was not found.` });
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.propagation.list'),
    metadata: {
      title: 'List Propagators',
      description: 'List the currently registered propagators.',
      category: 'Propagation',
      tags: ['propagation', 'list'],
    },
    execute: async () => {
      const manager = getManager();
      if (!manager) return err({ kind: 'no-engine', message: 'Propagation manager is unavailable.' });
      return ok(manager.list());
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.propagation.predict'),
    metadata: {
      title: 'Run Prediction',
      description: 'Run a prediction for the selected object.',
      category: 'Propagation',
      tags: ['propagation', 'predict'],
    },
    execute: async (args: unknown[]) => {
      const manager = getManager();
      if (!manager) return err({ kind: 'no-engine', message: 'Propagation manager is unavailable.' });
      const objectId = typeof args[0] === 'string' ? args[0] : undefined;
      if (!objectId) return err({ kind: 'invalid-argument', message: 'An object id is required.' });
      const predicted = await manager.predict(objectId, {
        simulationTime: Date.now(),
        deltaTimeMs: 1000,
        referenceFrame: 'argus.frame.eci' as never,
        coordinateTransformer: {} as never,
        configuration: {
          defaultDeltaTimeMs: 1000,
          defaultReferenceFrame: 'argus.frame.eci' as never,
          allowHotSwap: true,
          maxPredictionHorizonMs: 86400000,
          physicsConstants: {},
        },
        physicsConstants: {},
      });
      return predicted ? ok(predicted) : err({ kind: 'not-found', message: `No active propagation assignment for object "${objectId}".` });
    },
  } as never));

  return () => {
    for (const off of unsubs) off();
  };
}

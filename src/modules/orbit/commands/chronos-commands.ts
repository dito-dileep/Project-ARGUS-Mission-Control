import { asCommandId } from '../../../core/ids';
import type { CommandRegistry } from '../../../core/command';
import type { ServiceRegistry } from '../../../core/plugin';
import { err, ok } from '../../../core/types';
import type { SimulationClock } from '../time/simulation-clock';

interface ChronosCommandRegistrar {
  readonly commands: CommandRegistry;
  readonly services: ServiceRegistry;
}

export function registerChronosCommands(registrar: ChronosCommandRegistrar): () => void {
  const getClock = (): SimulationClock | undefined => registrar.services.get<SimulationClock>('argus.orbit.time');
  const unsubs: Array<() => void> = [];

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.chronos.start'),
    metadata: {
      title: 'Start Simulation',
      description: 'Start the ARGUS simulation clock.',
      category: 'Simulation',
      tags: ['simulation', 'time', 'start'],
    },
    execute: async () => {
      const clock = getClock();
      if (!clock) return err({ kind: 'no-engine', message: 'Simulation clock is unavailable.' });
      clock.start();
      return ok(undefined);
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.chronos.pause'),
    metadata: {
      title: 'Pause Simulation',
      description: 'Pause the ARGUS simulation clock.',
      category: 'Simulation',
      tags: ['simulation', 'time', 'pause'],
    },
    execute: async () => {
      const clock = getClock();
      if (!clock) return err({ kind: 'no-engine', message: 'Simulation clock is unavailable.' });
      clock.pause();
      return ok(undefined);
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.chronos.resume'),
    metadata: {
      title: 'Resume Simulation',
      description: 'Resume the ARGUS simulation clock.',
      category: 'Simulation',
      tags: ['simulation', 'time', 'resume'],
    },
    execute: async () => {
      const clock = getClock();
      if (!clock) return err({ kind: 'no-engine', message: 'Simulation clock is unavailable.' });
      clock.resume();
      return ok(undefined);
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.chronos.step'),
    metadata: {
      title: 'Step Simulation',
      description: 'Advance the ARGUS simulation by a fixed amount.',
      category: 'Simulation',
      tags: ['simulation', 'time', 'step'],
    },
    execute: async (args: unknown[]) => {
      const clock = getClock();
      if (!clock) return err({ kind: 'no-engine', message: 'Simulation clock is unavailable.' });
      const amount = typeof args[0] === 'number' ? args[0] : 1000;
      clock.step(amount);
      return ok({ seconds: amount / 1000 });
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId('argus.chronos.reset'),
    metadata: {
      title: 'Reset Simulation',
      description: 'Reset the ARGUS simulation clock to its initial time.',
      category: 'Simulation',
      tags: ['simulation', 'time', 'reset'],
    },
    execute: async () => {
      const clock = getClock();
      if (!clock) return err({ kind: 'no-engine', message: 'Simulation clock is unavailable.' });
      clock.setTime(Date.now());
      return ok(undefined);
    },
  } as never));

  return () => {
    for (const off of unsubs) off();
  };
}

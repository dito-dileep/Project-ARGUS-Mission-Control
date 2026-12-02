/**
 * Object commands — creation, deletion, selection, inspector, visibility.
 */

import { asCommandId, asEventName } from '../ids';
import type { EventBus } from '../event-bus';
import type { CommandRegistry } from '../command/command-registry';
import type { ServiceRegistry } from '../plugin';
import {
  OBJECT_SELECTION_SERVICE_ID,
  OBJECT_SERVICE_ID,
} from './types';
import type { ObjectRegistry } from './object-registry';
import type { ObjectSelectionService } from './object-selection';
import type { ArgusObjectInput, ObjectType } from './types';
import { asObjectId } from './types';

export function registerObjectCommands(args: {
  commands: CommandRegistry;
  services: ServiceRegistry;
  bus: EventBus;
}): () => void {
  const ids: string[] = [];

  const register = (
    id: string,
    title: string,
    handler: () => unknown,
    meta: { description: string; category: string; tags: string[] },
  ): void => {
    args.commands.register({
      id: asCommandId(id),
      metadata: { title, ...meta },
      async execute() {
        handler();
        return { ok: true, value: undefined };
      },
    });
    ids.push(id);
  };

  register(
    'argus.object.create',
    'Create Object',
    () => {
      const registry = args.services.get<ObjectRegistry>(OBJECT_SERVICE_ID);
      const selection = args.services.get<ObjectSelectionService>(OBJECT_SELECTION_SERVICE_ID);
      const object = registry?.create({
        name: `Demo ${Date.now() % 1000}`,
        type: 'generic',
        position: {
          latitude: (Math.random() - 0.5) * 120,
          longitude: (Math.random() - 0.5) * 360,
          altitudeMeters: 400_000 + Math.random() * 100_000,
        },
        metadata: { source: 'demo', phase: 'A1' },
      });
      if (object) selection?.select(object.id);
    },
    {
      description: 'Create a demo trackable object (no live satellites).',
      category: 'Objects',
      tags: ['object', 'create', 'demo'],
    },
  );

  register(
    'argus.object.delete-selected',
    'Delete Selected Object',
    () => {
      const registry = args.services.get<ObjectRegistry>(OBJECT_SERVICE_ID);
      const selection = args.services.get<ObjectSelectionService>(OBJECT_SELECTION_SERVICE_ID);
      const id = selection?.getSelected();
      if (id && registry) {
        registry.remove(id);
        selection?.clear();
      }
    },
    {
      description: 'Remove the currently selected object.',
      category: 'Objects',
      tags: ['object', 'delete', 'selection'],
    },
  );

  register(
    'argus.object.clear-selection',
    'Clear Object Selection',
    () => {
      args.services.get<ObjectSelectionService>(OBJECT_SELECTION_SERVICE_ID)?.clear();
    },
    {
      description: 'Deselect all objects.',
      category: 'Objects',
      tags: ['object', 'selection', 'clear'],
    },
  );

  register(
    'argus.inspector.open',
    'Open Inspector',
    () => {
      args.bus.publish(asEventName('inspector:open'), undefined);
    },
    {
      description: 'Open the object inspector panel.',
      category: 'View',
      tags: ['inspector', 'panel', 'object'],
    },
  );

  register(
    'argus.object.list',
    'List Objects',
    () => {
      const registry = args.services.get<ObjectRegistry>(OBJECT_SERVICE_ID);
      const objects = registry?.list() ?? [];
      args.bus.publish(asEventName('object:list-requested'), { count: objects.length });
    },
    {
      description: 'Query all registered objects.',
      category: 'Objects',
      tags: ['object', 'list'],
    },
  );

  register(
    'argus.mission.reset',
    'Reset Mission',
    () => {
      args.services.get<ObjectRegistry>(OBJECT_SERVICE_ID)?.clear();
      args.services.get<ObjectSelectionService>(OBJECT_SELECTION_SERVICE_ID)?.clear();
    },
    {
      description: 'Clear all objects and reset selection state.',
      category: 'Mission',
      tags: ['mission', 'reset'],
    },
  );

  register(
    'argus.ui.toggle-sidebar',
    'Toggle Sidebar',
    () => {
      args.bus.publish(asEventName('ui:toggle-sidebar'), undefined);
    },
    {
      description: 'Show or hide the module sidebar.',
      category: 'View',
      tags: ['ui', 'sidebar', 'toggle'],
    },
  );

  return () => {
    for (const id of ids) args.commands.unregister(asCommandId(id));
  };
}

export function buildObjectInput(type: ObjectType, name: string): ArgusObjectInput {
  return {
    name,
    type,
    position: { latitude: 0, longitude: 0, altitudeMeters: 0 },
    metadata: { createdBy: 'command' },
  };
}

export { asObjectId };

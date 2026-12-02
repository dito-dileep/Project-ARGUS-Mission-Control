/**
 * Layer visibility commands for the command palette.
 */

import { asCommandId } from '../ids';
import type { CommandRegistry } from '../command/command-registry';
import type { ServiceRegistry } from '../plugin';
import { GLOBE_SERVICE_ID, type GlobeService } from '../../modules/globe/globe-plugin';
import { asLayerId } from '../../modules/globe/types/ids';

const TOGGLE_LAYERS: ReadonlyArray<{ id: string; title: string }> = [
  { id: 'satellites', title: 'Toggle Satellites Layer' },
  { id: 'aircraft', title: 'Toggle Aircraft Layer' },
  { id: 'ships', title: 'Toggle Ships Layer' },
  { id: 'weather', title: 'Toggle Weather Layer' },
  { id: 'sensors', title: 'Toggle Sensors Layer' },
  { id: 'ground-stations', title: 'Toggle Ground Stations Layer' },
  { id: 'heatmaps', title: 'Toggle Heatmaps Layer' },
  { id: 'coverage', title: 'Toggle Coverage Layer' },
  { id: 'routes', title: 'Toggle Mission Routes Layer' },
  { id: 'grid', title: 'Toggle Grid Layer' },
  { id: 'atmosphere', title: 'Toggle Atmosphere Layer' },
  { id: 'labels', title: 'Toggle Labels Layer' },
];

export function registerLayerCommands(args: {
  commands: CommandRegistry;
  services: ServiceRegistry;
}): () => void {
  const ids: string[] = [];

  for (const layer of TOGGLE_LAYERS) {
    const commandId = `argus.layer.toggle.${layer.id}`;
    args.commands.register({
      id: asCommandId(commandId),
      metadata: {
        title: layer.title,
        description: `Enable or disable the ${layer.id} visualization layer.`,
        category: 'Layers',
        tags: ['layer', layer.id, 'visibility'],
      },
      async execute() {
        const engine = args.services.get<GlobeService>(GLOBE_SERVICE_ID)?.getEngine();
        if (!engine) return { ok: true, value: undefined };
        const layerMgr = engine.layers();
        const existing = layerMgr.get(asLayerId(layer.id));
        if (existing) {
          layerMgr.setEnabled(asLayerId(layer.id), !existing.enabled);
        }
        return { ok: true, value: undefined };
      },
    });
    ids.push(commandId);
  }

  const cameraPresets = [
    { id: 'argus.globe.world', title: 'Camera — World View' },
    { id: 'argus.globe.home', title: 'Camera — Home View' },
    { id: 'argus.globe.north-pole', title: 'Camera — North Pole' },
    { id: 'argus.globe.equator', title: 'Camera — Equator' },
  ];

  for (const preset of cameraPresets) {
    ids.push(preset.id);
  }

  return () => {
    for (const id of ids) {
      if (id.startsWith('argus.layer.')) {
        args.commands.unregister(asCommandId(id));
      }
    }
  };
}

/**
 * Globe commands — every command the Earth engine registers with
 * the core CommandRegistry.
 */

import { asCommandId } from '../../../core/ids';
import type { CommandRegistry } from '../../../core/command';
import type { ServiceRegistry } from '../../../core/plugin';
import { GLOBE_SERVICE_ID } from '../globe-plugin';
import type { GlobeService } from '../globe-plugin';
import { asLayerId } from '../types/ids';
import type { CameraPresetId } from '../types/ids';

export interface GlobeCommandIds {
  readonly goWorld: string;
  readonly goNorthPole: string;
  readonly goSouthPole: string;
  readonly goEquator: string;
  readonly goHome: string;
  readonly resetView: string;
  readonly focusEarth: string;
  readonly homeCamera: string;
  readonly storePreset: string;
  readonly loadPreset: string;
  readonly toggleGrid: string;
  readonly toggleEarthSurface: string;
  readonly toggleAtmosphere: string;
  readonly toggleLabels: string;
  readonly toggleDebug: string;
  readonly toggleDiagnostics: string;
  readonly reloadGlobe: string;
}

export const GLOBE_COMMAND_IDS: GlobeCommandIds = {
  goWorld: 'argus.globe.go-world',
  goNorthPole: 'argus.globe.go-north-pole',
  goSouthPole: 'argus.globe.go-south-pole',
  goEquator: 'argus.globe.go-equator',
  goHome: 'argus.globe.go-home',
  resetView: 'argus.globe.reset-view',
  focusEarth: 'argus.globe.focus-earth',
  homeCamera: 'argus.globe.home-camera',
  storePreset: 'argus.globe.store-preset',
  loadPreset: 'argus.globe.load-preset',
  toggleGrid: 'argus.globe.toggle-grid',
  toggleEarthSurface: 'argus.globe.toggle-surface',
  toggleAtmosphere: 'argus.globe.toggle-atmosphere',
  toggleLabels: 'argus.globe.toggle-labels',
  toggleDebug: 'argus.globe.toggle-debug',
  toggleDiagnostics: 'argus.diagnostics.toggle-overlay',
  reloadGlobe: 'argus.globe.reload',
};

interface GlobeCommandRegistrar {
  readonly commands: CommandRegistry;
  readonly services: ServiceRegistry;
}

export function registerGlobeCommands(registrar: GlobeCommandRegistrar): () => void {
  const getEngine = () =>
    registrar.services.get<GlobeService>(GLOBE_SERVICE_ID)?.getEngine();

  const unsubs: Array<() => void> = [];

  const presetCommand = (
    id: string,
    title: string,
    description: string,
    presetId: CameraPresetId,
  ) => {
    unsubs.push(registrar.commands.register({
      id: asCommandId(id),
      metadata: { title, description, category: 'Globe', tags: ['camera', 'preset'] },
      execute: async () => {
        const engine = getEngine();
        if (!engine) return { ok: false, error: { kind: 'no-engine' } };
        await engine.flyToPreset(presetId);
        return { ok: true, value: undefined };
      },
    } as never));
  };

  presetCommand(GLOBE_COMMAND_IDS.goWorld, 'Globe — World View', 'Move the camera to the default world view.', 'argus.globe.world' as CameraPresetId);
  presetCommand(GLOBE_COMMAND_IDS.goNorthPole, 'Globe — North Pole', 'Look down at the North Pole.', 'argus.globe.north-pole' as CameraPresetId);
  presetCommand(GLOBE_COMMAND_IDS.goSouthPole, 'Globe — South Pole', 'Look up at the South Pole.', 'argus.globe.south-pole' as CameraPresetId);
  presetCommand(GLOBE_COMMAND_IDS.goEquator, 'Globe — Equatorial', 'Look at the equatorial belt.', 'argus.globe.equator' as CameraPresetId);
  presetCommand(GLOBE_COMMAND_IDS.goHome, 'Globe — Home Camera', 'Return to the mission control home view.', 'argus.globe.home' as CameraPresetId);

  unsubs.push(registrar.commands.register({
    id: asCommandId(GLOBE_COMMAND_IDS.resetView),
    metadata: {
      title: 'Globe — Reset Camera',
      description: 'Return the camera to the default position and orientation.',
      category: 'Globe',
      tags: ['camera', 'reset'],
    },
    execute: async () => {
      await getEngine()?.resetCamera();
      return { ok: true, value: undefined };
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId(GLOBE_COMMAND_IDS.focusEarth),
    metadata: {
      title: 'Globe — Focus Earth',
      description: 'Fly to a closer equatorial view of Earth.',
      category: 'Globe',
      tags: ['camera', 'focus'],
    },
    execute: async () => {
      await getEngine()?.focusEarth();
      return { ok: true, value: undefined };
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId(GLOBE_COMMAND_IDS.homeCamera),
    metadata: {
      title: 'Globe — Go Home',
      description: 'Fly to the mission control overview camera.',
      category: 'Globe',
      tags: ['camera', 'home'],
    },
    execute: async () => {
      await getEngine()?.flyHome();
      return { ok: true, value: undefined };
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId(GLOBE_COMMAND_IDS.storePreset),
    metadata: {
      title: 'Globe — Store Camera Preset',
      description: 'Save the current camera position as a preset.',
      category: 'Globe',
      tags: ['camera', 'preset', 'store'],
    },
    execute: () => {
      const engine = getEngine();
      if (!engine) return { ok: false, error: { kind: 'no-engine' } };
      engine.storePreset('user-preset', 'User Preset');
      return { ok: true, value: undefined };
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId(GLOBE_COMMAND_IDS.loadPreset),
    metadata: {
      title: 'Globe — Load Camera Preset',
      description: 'Fly to a stored camera preset.',
      category: 'Globe',
      tags: ['camera', 'preset', 'load'],
    },
    execute: async () => {
      await getEngine()?.loadPreset('user-preset');
      return { ok: true, value: undefined };
    },
  } as never));

  unsubs.push(registrar.commands.register({
    id: asCommandId(GLOBE_COMMAND_IDS.reloadGlobe),
    metadata: {
      title: 'Globe — Reload Globe',
      description: 'Reload the globe renderer and imagery layers.',
      category: 'Globe',
      tags: ['globe', 'reload'],
    },
    execute: async () => {
      await getEngine()?.reloadGlobe();
      return { ok: true, value: undefined };
    },
  } as never));

  const toggleLayer = (commandId: string, layerId: string, title: string) => {
    unsubs.push(registrar.commands.register({
      id: asCommandId(commandId),
      metadata: {
        title,
        description: `Enable or disable the "${layerId}" layer.`,
        category: 'Globe',
        tags: ['layer', layerId],
      },
      execute: () => {
        const engine = getEngine();
        if (!engine) return { ok: false, error: { kind: 'no-engine' } };
        const layer = engine.layers().get(asLayerId(layerId));
        if (!layer) return { ok: false, error: { kind: 'unknown-layer' } };
        engine.layers().setEnabled(asLayerId(layerId), !layer.enabled);
        return { ok: true, value: { enabled: !layer.enabled } };
      },
    } as never));
  };

  toggleLayer(GLOBE_COMMAND_IDS.toggleGrid, 'grid', 'Globe — Toggle Grid');
  toggleLayer(GLOBE_COMMAND_IDS.toggleEarthSurface, 'earth-surface', 'Globe — Toggle Imagery');
  toggleLayer(GLOBE_COMMAND_IDS.toggleAtmosphere, 'atmosphere', 'Globe — Toggle Atmosphere');
  toggleLayer(GLOBE_COMMAND_IDS.toggleLabels, 'labels', 'Globe — Toggle Labels');
  toggleLayer(GLOBE_COMMAND_IDS.toggleDebug, 'debug', 'Globe — Toggle Debug');

  return () => {
    for (const off of unsubs) off();
  };
}

import type { ReactNode } from 'react';

/**
 * Stable identifier for every future module.
 * Adding a new module means adding one variant here — nothing else.
 */
export type ModuleId =
  | 'globe'
  | 'satellites'
  | 'aircraft'
  | 'ships'
  | 'weather'
  | 'telemetry'
  | 'server'
  | 'drone'
  | 'iot'
  | 'ai';

/**
 * Human-readable metadata describing a future module.
 * The shell renders navigation entries and capability panels from this list,
 * so adding a module does not require touching layout components.
 */
export interface ModuleDescriptor {
  readonly id: ModuleId;
  readonly label: string;
  readonly description: string;
  readonly icon: string; // unicode glyph or short text label
}

export const MODULE_REGISTRY: ReadonlyArray<ModuleDescriptor> = [
  {
    id: 'globe',
    label: 'Globe',
    description: 'Interactive 3D Earth and geospatial context.',
    icon: '◐',
  },
  {
    id: 'satellites',
    label: 'Satellites',
    description: 'Satellite telemetry and orbital tracking.',
    icon: '✦',
  },
  {
    id: 'aircraft',
    label: 'Aircraft',
    description: 'ADS-B aircraft tracking.',
    icon: '✈',
  },
  {
    id: 'ships',
    label: 'Ships',
    description: 'AIS maritime vessel tracking.',
    icon: '⚓',
  },
  {
    id: 'weather',
    label: 'Weather',
    description: 'Weather systems and atmospheric overlays.',
    icon: '☁',
  },
  {
    id: 'telemetry',
    label: 'Telemetry',
    description: 'Generic telemetry streams and instrumentation.',
    icon: '⌁',
  },
  {
    id: 'server',
    label: 'Servers',
    description: 'Local servers and home-lab infrastructure.',
    icon: '▣',
  },
  {
    id: 'drone',
    label: 'Drones',
    description: 'Drone telemetry and mission control.',
    icon: '✺',
  },
  {
    id: 'iot',
    label: 'IoT',
    description: 'ESP32 devices and IoT sensor meshes.',
    icon: '◈',
  },
  {
    id: 'ai',
    label: 'AI',
    description: 'AI-powered situational awareness.',
    icon: '◉',
  },
];

/**
 * Render-prop signature for module placeholders. Future implementations
 * will swap their real root in here without changing the shell.
 */
export interface ModuleSlot {
  readonly id: ModuleId;
  readonly render: () => ReactNode;
}
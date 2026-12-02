/**
 * Globe layer and lighting types shared between the rendering
 * abstraction and the Earth engine orchestration layer.
 */

/** Known globe layer identifiers managed by the layer bridge. */
export type GlobeLayerId =
  | 'imagery'
  | 'terrain'
  | 'atmosphere'
  | 'grid'
  | 'labels'
  | 'selection'
  | 'debug'
  | 'satellites'
  | 'aircraft'
  | 'ships'
  | 'weather'
  | 'telemetry'
  | 'routes'
  | 'sensors'
  | 'heatmaps'
  | 'ground-stations'
  | 'coverage';

export interface GlobeLayerState {
  readonly id: GlobeLayerId;
  readonly displayName: string;
  readonly enabled: boolean;
}

export interface LightingConfig {
  /** UTC epoch seconds driving the sun position. */
  readonly utcSeconds: number;
  /** Optional fixed sun direction in ECEF (unit vector). */
  readonly sunDirectionEcef?: readonly [number, number, number];
  readonly ambientIntensity?: number;
  readonly sunIntensity?: number;
}

/** Result of a globe pick / hover interaction. */
export interface PickResult {
  readonly objectId: string | null;
  readonly longitude: number;
  readonly latitude: number;
  readonly height: number;
}

/** Callbacks for selection framework integration. */
export interface SelectionCallbacks {
  readonly onPick?: (result: PickResult | null) => void;
  readonly onHover?: (result: PickResult | null) => void;
  readonly onFocus?: (objectId: string) => void;
}

/** Maps Earth engine layer ids to renderer layer ids. */
export const EARTH_LAYER_TO_RENDERER: Readonly<Record<string, GlobeLayerId>> = {
  'earth-surface': 'imagery',
  terrain: 'terrain',
  atmosphere: 'atmosphere',
  grid: 'grid',
  labels: 'labels',
  selection: 'selection',
  debug: 'debug',
  satellites: 'satellites',
  aircraft: 'aircraft',
  ships: 'ships',
  weather: 'weather',
  routes: 'routes',
  sensors: 'sensors',
  heatmaps: 'heatmaps',
  'ground-stations': 'ground-stations',
  coverage: 'coverage',
};

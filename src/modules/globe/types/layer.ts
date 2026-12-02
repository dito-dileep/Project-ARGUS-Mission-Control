/**
 * Layer — a named, ordered collection of renderables.
 *
 * Layers are independent: enabling/disabling one does not touch the
 * others. Layers render in `order` ascending; ties broken by id.
 * Future layers include satellites, aircraft, weather, ships,
 * sensors, heatmaps, labels, routes, selection highlight, debug
 * overlay, diagnostics.
 */

import type { Renderable } from './renderable';
import type { LayerId } from './ids';

export type LayerKind =
  | 'earth-surface'
  | 'terrain'
  | 'atmosphere'
  | 'clouds'
  | 'grid'
  | 'labels'
  | 'route'
  | 'sensor'
  | 'satellite'
  | 'aircraft'
  | 'ship'
  | 'weather'
  | 'heatmap'
  | 'ground-station'
  | 'coverage'
  | 'selection'
  | 'debug'
  | 'diagnostics';

export interface LayerDescriptor {
  readonly id: LayerId;
  readonly displayName: string;
  readonly kind: LayerKind;
  /** Lower renders first (i.e. behind). Default 0. */
  readonly order?: number;
  /** Whether the layer is visible at startup. */
  readonly defaultEnabled?: boolean;
}

export interface Layer {
  readonly descriptor: LayerDescriptor;
  readonly enabled: boolean;
  readonly order: number;
  attach(renderable: Renderable): void;
  detach(id: string): void;
  setEnabled(enabled: boolean): void;
  setOrder(order: number): void;
  getRenderables(): ReadonlyArray<Renderable>;
}

export type LayerListenerEvent =
    | { readonly kind: 'enabled'; readonly id: LayerId }
    | { readonly kind: 'disabled'; readonly id: LayerId }
    | { readonly kind: 'reordered'; readonly order: ReadonlyArray<LayerId> }
    | { readonly kind: 'attached'; readonly id: LayerId; readonly renderableId: string }
    | { readonly kind: 'detached'; readonly id: LayerId; readonly renderableId: string };

export type LayerListener = (event: LayerListenerEvent) => void;


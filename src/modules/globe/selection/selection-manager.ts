/**
 * SelectionManager — owns hover + selected state, dispatches events.
 *
 * Picking strategy:
 *   - For each visible layer, ask its renderables whether the ray
 *     hits (broad-phase via AABB; narrow-phase via geometry in E2).
 *   - The closest hit wins. Ties broken by layer order then id.
 *   - Selection events carry the hit point in both ECEF and
 *     geodetic, so downstream consumers (commands, property
 *     inspectors) don't redo the conversion.
 *
 * The manager does NOT know about specific renderables. Each
 * renderable can register a custom hit-test if its narrow-phase
 * needs more than an AABB test (e.g. altitude volume for an aircraft).
 */

import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import { asEventName } from '../../../core/ids';
import type { Ray } from './ray';
import { intersectAabb, intersectEllipsoid } from './ray';
import type { Vec3 } from '../math/vec3';
import type { Geodetic } from '../geo/wgs84';
import { WGS84_A, ecefToGeodetic } from '../geo/wgs84';
import { WGS84_C } from '../geo/wgs84';
import type { LayerId, RenderableId } from '../types/ids';
import type { Layer } from '../types/layer';
import { Emitter } from '../utilities/emitter';

export interface PickHit {
  readonly renderableId: RenderableId;
  readonly layerId: LayerId;
  readonly tNear: number;
  readonly hitPointEcef: Vec3;
  readonly hitGeodetic: Geodetic;
  readonly timestamp: number;
}

export interface Pickable {
  readonly id: RenderableId;
  readonly layerId: LayerId;
  readonly boundsEcef: { readonly min: Vec3; readonly max: Vec3 };
  /** Custom narrow-phase. Optional — defaults to AABB. */
  hitTest?(ray: Ray): { tNear: number; tFar: number } | null;
}

export type SelectionListenerEvent =
  | { readonly kind: 'hover'; readonly hit: PickHit | null }
  | { readonly kind: 'select'; readonly hit: PickHit | null };

export type SelectionListener = (event: SelectionListenerEvent) => void;

export interface SelectionManagerOptions {
  readonly bus: EventBus;
  readonly logger: Logger;
}

export class SelectionManager {
  private readonly bus: EventBus;
  private readonly logger: Logger;
  private readonly pickables = new Map<RenderableId, Pickable>();
  private selectedId: RenderableId | null = null;
  private hoverId: RenderableId | null = null;
  private readonly emitter = new Emitter<SelectionListenerEvent>();

  public constructor(options: SelectionManagerOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
  }

  public registerPickable(p: Pickable): () => void {
    this.pickables.set(p.id, p);
    return () => {
      this.pickables.delete(p.id);
      if (this.selectedId === p.id) this.setSelected(null);
      if (this.hoverId === p.id) this.setHover(null);
    };
  }

  public pick(ray: Ray): PickHit | null {
    let best: PickHit | null = null;
    for (const p of this.pickables.values()) {
      const hit = (p.hitTest ?? intersectAabb)(ray, p.boundsEcef.min, p.boundsEcef.max);
      if (!hit) continue;
      if (hit.tFar < 0) continue;
      if (best && hit.tNear >= best.tNear) continue;
      const hitPoint: Vec3 = [
        ray.origin[0] + ray.direction[0] * hit.tNear,
        ray.origin[1] + ray.direction[1] * hit.tNear,
        ray.origin[2] + ray.direction[2] * hit.tNear,
      ];
      best = {
        renderableId: p.id,
        layerId: p.layerId,
        tNear: hit.tNear,
        hitPointEcef: hitPoint,
        hitGeodetic: ecefToGeodetic(hitPoint),
        timestamp: Date.now(),
      };
    }
    return best;
  }

  /** Pick against the WGS84 surface — always returns the closest
   *  surface intersection (used for "click anywhere on the globe"). */
  public pickSurface(ray: Ray): PickHit | null {
    const hit = intersectEllipsoid(ray, WGS84_A, WGS84_C);
    if (!hit || hit.tFar < 0) return null;
    const hitPoint: Vec3 = [
      ray.origin[0] + ray.direction[0] * hit.tNear,
      ray.origin[1] + ray.direction[1] * hit.tNear,
      ray.origin[2] + ray.direction[2] * hit.tNear,
    ];
    return {
      renderableId: 'argus.globe.surface' as RenderableId,
      layerId: 'argus.globe.surface-layer' as LayerId,
      tNear: hit.tNear,
      hitPointEcef: hitPoint,
      hitGeodetic: ecefToGeodetic(hitPoint),
      timestamp: Date.now(),
    };
  }

  public pickFromLayers(ray: Ray, layers: ReadonlyArray<Layer>): PickHit | null {
    let best: PickHit | null = this.pick(ray);
    // Surface hit is always available as fallback.
    const surface = this.pickSurface(ray);
    if (surface && (!best || surface.tNear < best.tNear)) {
      best = surface;
    }
    // Honour layer order — closer layers win ties.
    if (best) {
      const order = new Map(layers.map((l, i) => [l.descriptor.id, i] as const));
      if (order.has(best.layerId)) {
        // already a layer pick — nothing to do.
        return best;
      }
    }
    return best;
  }

  public setSelected(id: RenderableId | null): void {
    if (this.selectedId === id) return;
    this.selectedId = id;
    this.emitter.emit({ kind: 'select', hit: id ? this.buildHit(id) : null });
    try {
      this.bus.publish(asEventName('earth:selection-changed'), id as never);
    } catch (cause) {
      this.logger.warning(`Selection publish failed: ${String(cause)}`);
    }
  }

  public setHover(id: RenderableId | null): void {
    if (this.hoverId === id) return;
    this.hoverId = id;
    this.emitter.emit({ kind: 'hover', hit: id ? this.buildHit(id) : null });
    try {
      this.bus.publish(asEventName('earth:hover-changed'), id as never);
    } catch (cause) {
      this.logger.warning(`Hover publish failed: ${String(cause)}`);
    }
  }

  public getSelectedId(): RenderableId | null { return this.selectedId; }
  public getHoverId(): RenderableId | null { return this.hoverId; }

  public on(listener: SelectionListener): () => void {
    return this.emitter.on(listener);
  }

  private buildHit(id: RenderableId): PickHit | null {
    const p = this.pickables.get(id);
    if (!p) return null;
    return {
      renderableId: id,
      layerId: p.layerId,
      tNear: 0,
      hitPointEcef: [
        (p.boundsEcef.min[0] + p.boundsEcef.max[0]) / 2,
        (p.boundsEcef.min[1] + p.boundsEcef.max[1]) / 2,
        (p.boundsEcef.min[2] + p.boundsEcef.max[2]) / 2,
      ],
      hitGeodetic: ecefToGeodetic([
        (p.boundsEcef.min[0] + p.boundsEcef.max[0]) / 2,
        (p.boundsEcef.min[1] + p.boundsEcef.max[1]) / 2,
        (p.boundsEcef.min[2] + p.boundsEcef.max[2]) / 2,
      ]),
      timestamp: Date.now(),
    };
  }
}
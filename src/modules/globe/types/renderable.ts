/**
 * Renderable — anything the engine knows how to draw.
 *
 * The engine defines a strict, renderable-agnostic interface. The
 * globe, satellites, aircraft, ships, weather overlays, heatmaps,
 * mission routes, debug grids — all implement this same contract.
 *
 * Layers group renderables. Each layer owns its lifecycle and is
 * responsible for its own batching, LOD, and culling.
 */

import type { Vec3 } from '../math/vec3';
import type { RenderableId } from './ids';

export interface RenderableDescriptor {
  readonly id: RenderableId;
  readonly displayName: string;
  /** ECEF AABB used by broad-phase culling. */
  readonly boundsEcef: {
    readonly min: Vec3;
    readonly max: Vec3;
  };
}

export interface RenderContext {
  /** View matrix (world → camera). */
  readonly view: Float32Array;
  /** Projection matrix (camera → clip space). */
  readonly projection: Float32Array;
  /** View-projection matrix (world → clip space). */
  readonly viewProjection: Float32Array;
  /** Camera position in ECEF (for shader-side distance attenuation). */
  readonly cameraPositionEcef: Vec3;
  /** Current logical time (seconds since engine start). */
  readonly timeSeconds: number;
  /** Time delta (seconds since previous frame). */
  readonly deltaSeconds: number;
  /** Device pixel ratio (HiDPI). */
  readonly devicePixelRatio: number;
}

/** Result emitted by a renderable per frame. */
export interface RenderDrawCall {
  readonly meshId: string;
  readonly matrix: Float32Array;
  readonly materialId: string;
  readonly sortKey: number;
}

/** Renderable lifecycle hooks. */
export interface Renderable {
  readonly descriptor: RenderableDescriptor;
  /** Called once when the renderable is attached to a layer. */
  initialize?(): void | Promise<void>;
  /** Called every frame the layer is visible. */
  update(ctx: RenderContext): void;
  /** Called every frame after update — produce draw calls. */
  draw(ctx: RenderContext): ReadonlyArray<RenderDrawCall>;
  /** Called when detached or engine disposes. */
  dispose(): void;
}

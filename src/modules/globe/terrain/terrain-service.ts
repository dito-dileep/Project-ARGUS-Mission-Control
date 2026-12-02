/**
 * Terrain — placeholder for E1; explicit hook for E2+.
 *
 * Phase E1 treats the Earth as a single UV-sphere with a solid
 * colour material (the 'lambert' shader). No elevation, no tiles,
 * no streaming.
 *
 * Phase E2 will introduce:
 *   - heightmap-driven displacement (quantised mesh tiles)
 *   - tile streaming from a remote source (Bing / Mapbox / SRTM)
 *   - GPU LOD selection per camera frustum
 *   - geometry cache (LRU, keyed by tile-id)
 *
 * The `TerrainService` interface is published now so modules
 * (route planning, weather altitude, sensor cones) can compile
 * against it before the data backend exists.
 */

import { asLayerId, asRenderableId } from '../types/ids';
import type { LayerId } from '../types/ids';
import type { Geodetic } from '../geo/wgs84';
import type { Renderable, RenderContext, RenderableDescriptor, RenderDrawCall } from '../types/renderable';

export interface TerrainSample {
  readonly geodetic: Geodetic;
  /** Ellipsoidal height (m) for the requested point. */
  readonly heightMeters: number;
  /** Slope (radians) — 0 = flat, π/2 = vertical. */
  readonly slopeRadians: number;
}

export interface TerrainService {
  readonly layerId: LayerId;
  sampleHeight(latitudeRadians: number, longitudeRadians: number): Promise<TerrainSample>;
  /** Synchronous best-effort — returns 0 when the data isn't loaded yet. */
  sampleHeightSync(latitudeRadians: number, longitudeRadians: number): number;
  /**
   * Future: attach a renderable that draws the terrain mesh
   * produced by the streaming pipeline. No-op in E1.
   */
  attachSurfaceRenderable?(renderable: Renderable): void;
}

/**
 * Phase E1 stub — returns zero elevation. The real implementation
 * will replace this without API changes for downstream consumers.
 */
export class StubTerrainService implements TerrainService {
  public readonly layerId: LayerId = asLayerId('terrain');
  public async sampleHeight(): Promise<TerrainSample> {
    return { geodetic: { latitudeRadians: 0, longitudeRadians: 0, heightMeters: 0 }, heightMeters: 0, slopeRadians: 0 };
  }
  public sampleHeightSync(): number {
    return 0;
  }
  public attachSurfaceRenderable(): void {
    // Phase E1: surface is drawn by SurfaceRenderable, not terrain.
  }
}

/**
 * SurfaceRenderable — the planet's lit sphere, owned by the Earth
 * engine at startup. In E2 this renderable will be replaced by
 * a tiled-mesh renderable owned by the TerrainService.
 */
export class SurfaceRenderable implements Renderable {
  public readonly descriptor: RenderableDescriptor;
  private readonly baseColor: readonly [number, number, number];

  public constructor(baseColor: readonly [number, number, number] = [0.18, 0.32, 0.55]) {
    this.baseColor = baseColor;
    this.descriptor = {
      id: asRenderableId('argus.globe.surface.sphere'),
      displayName: 'Earth Surface',
      boundsEcef: {
        min: [-6_378_137, -6_378_137, -6_356_752],
        max: [6_378_137, 6_378_137, 6_356_752],
      },
    };
  }

  public meshId(): string {
    return 'argus.globe.surface.mesh';
  }

  public update(_ctx: RenderContext): void {
    // Surface has no per-frame state in E1.
  }

  public draw(ctx: RenderContext): ReadonlyArray<RenderDrawCall> {
    const identity = new Float32Array(16);
    identity[0] = 1; identity[5] = 1; identity[10] = 1; identity[15] = 1;
    void ctx;
    void this.baseColor;
    return [
      {
        meshId: this.meshId(),
        materialId: 'argus.globe.lambert',
        matrix: identity,
        sortKey: 10,
      },
    ];
  }

  public dispose(): void {
    // Mesh cleanup handled by renderer cache.
  }
}
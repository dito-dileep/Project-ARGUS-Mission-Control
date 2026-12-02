/**
 * Spatial Index — coarse grid-based lookup for object positions.
 * Renderer-independent; suitable for future streaming and filtering.
 */

import type { ArgusObjectId, ObjectPosition } from './types';

const CELL_SIZE_DEG = 5;

function cellKey(position: ObjectPosition): string {
  const latCell = Math.floor(position.latitude / CELL_SIZE_DEG);
  const lonCell = Math.floor(position.longitude / CELL_SIZE_DEG);
  return `${latCell}:${lonCell}`;
}

export class SpatialIndex {
  private readonly cells = new Map<string, Set<ArgusObjectId>>();
  private readonly positions = new Map<ArgusObjectId, ObjectPosition>();

  public insert(id: ArgusObjectId, position: ObjectPosition): void {
    this.remove(id);
    this.positions.set(id, position);
    const key = cellKey(position);
    let set = this.cells.get(key);
    if (!set) {
      set = new Set();
      this.cells.set(key, set);
    }
    set.add(id);
  }

  public remove(id: ArgusObjectId): void {
    const prev = this.positions.get(id);
    if (!prev) return;
    const key = cellKey(prev);
    this.cells.get(key)?.delete(id);
    this.positions.delete(id);
  }

  public update(id: ArgusObjectId, position: ObjectPosition): void {
    this.insert(id, position);
  }

  /** Find objects within a bounding box (degrees). */
  public queryBounds(
    minLat: number,
    maxLat: number,
    minLon: number,
    maxLon: number,
  ): ReadonlyArray<ArgusObjectId> {
    const results = new Set<ArgusObjectId>();
    const minLatCell = Math.floor(minLat / CELL_SIZE_DEG);
    const maxLatCell = Math.floor(maxLat / CELL_SIZE_DEG);
    const minLonCell = Math.floor(minLon / CELL_SIZE_DEG);
    const maxLonCell = Math.floor(maxLon / CELL_SIZE_DEG);

    for (let lat = minLatCell; lat <= maxLatCell; lat += 1) {
      for (let lon = minLonCell; lon <= maxLonCell; lon += 1) {
        const set = this.cells.get(`${lat}:${lon}`);
        if (!set) continue;
        for (const id of set) results.add(id);
      }
    }
    return Array.from(results);
  }

  /** Find nearest objects to a point (returns ids sorted by distance). */
  public queryNearest(
    position: ObjectPosition,
    limit = 10,
  ): ReadonlyArray<ArgusObjectId> {
    const candidates = this.queryBounds(
      position.latitude - CELL_SIZE_DEG,
      position.latitude + CELL_SIZE_DEG,
      position.longitude - CELL_SIZE_DEG,
      position.longitude + CELL_SIZE_DEG,
    );

    return candidates
      .map((id) => {
        const pos = this.positions.get(id);
        if (!pos) return { id, dist: Infinity };
        const dLat = pos.latitude - position.latitude;
        const dLon = pos.longitude - position.longitude;
        return { id, dist: dLat * dLat + dLon * dLon };
      })
      .sort((a, b) => a.dist - b.dist)
      .slice(0, limit)
      .map((entry) => entry.id);
  }

  public clear(): void {
    this.cells.clear();
    this.positions.clear();
  }
}

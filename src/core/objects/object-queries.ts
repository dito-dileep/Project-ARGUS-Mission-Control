/**
 * Object Queries — composable query helpers over the object registry.
 */

import type { ArgusObject, ObjectLifecycleState, ObjectStatusLevel, ObjectType } from './types';

export interface ObjectQueryFilter {
  readonly type?: ObjectType | ReadonlyArray<ObjectType>;
  readonly status?: ObjectStatusLevel | ReadonlyArray<ObjectStatusLevel>;
  readonly lifecycle?: ObjectLifecycleState | ReadonlyArray<ObjectLifecycleState>;
  readonly visible?: boolean;
  readonly selected?: boolean;
  readonly search?: string;
}

function matchesArray<T>(value: T, filter: T | ReadonlyArray<T>): boolean {
  return Array.isArray(filter) ? filter.includes(value) : value === filter;
}

export function queryObjects(
  objects: ReadonlyArray<ArgusObject>,
  filter?: ObjectQueryFilter,
): ReadonlyArray<ArgusObject> {
  if (!filter) return objects;

  return objects.filter((obj) => {
    if (filter.type !== undefined && !matchesArray(obj.type, filter.type)) return false;
    if (filter.status !== undefined && !matchesArray(obj.status, filter.status)) return false;
    if (filter.lifecycle !== undefined && !matchesArray(obj.lifecycle, filter.lifecycle)) return false;
    if (filter.visible !== undefined && obj.visible !== filter.visible) return false;
    if (filter.selected !== undefined && obj.selected !== filter.selected) return false;
    if (filter.search) {
      const q = filter.search.trim().toLowerCase();
      if (!q) return true;
      const haystack = [obj.id, obj.name, obj.type, ...Object.keys(obj.metadata), ...Object.values(obj.metadata).map(String)].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function groupByType(
  objects: ReadonlyArray<ArgusObject>,
): ReadonlyMap<ObjectType, ReadonlyArray<ArgusObject>> {
  const map = new Map<ObjectType, ArgusObject[]>();
  for (const obj of objects) {
    const list = map.get(obj.type) ?? [];
    list.push(obj);
    map.set(obj.type, list);
  }
  return map;
}

export function countByType(
  objects: ReadonlyArray<ArgusObject>,
): ReadonlyMap<ObjectType, number> {
  const counts = new Map<ObjectType, number>();
  for (const obj of objects) {
    counts.set(obj.type, (counts.get(obj.type) ?? 0) + 1);
  }
  return counts;
}

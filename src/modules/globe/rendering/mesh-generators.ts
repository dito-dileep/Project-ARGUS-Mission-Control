/**
 * MeshGenerators — pure-data geometry builders used by renderables.
 *
 * Each generator returns a typed `MeshData` carrying interleaved or
 * separated buffers; the renderer uploads them to GPU on first use.
 *
 * Convention: positions are ECEF (metres). Normals are ECEF unit
 * vectors. Indices are 16-bit when count < 65535, 32-bit otherwise.
 */

import type { Vec3 } from '../math/vec3';
import { WGS84_A, WGS84_C } from '../geo/wgs84';

export interface MeshData {
  readonly id: string;
  readonly positions: Float32Array;
  readonly normals?: Float32Array;
  readonly indices: Uint16Array | Uint32Array;
  readonly kind: 'triangle-list' | 'line-list' | 'points';
}

export interface SphereMeshOptions {
  /** Id used by the cache + draw calls. */
  readonly id: string;
  /** Equatorial radius in metres. */
  readonly radius?: number;
  /** Polar radius in metres (WGS84 by default). */
  readonly polarRadius?: number;
  /** Latitude segments (around). */
  readonly latitudeBands?: number;
  /** Longitude segments (top to bottom). */
  readonly longitudeBands?: number;
}

/** Build a UV-sphere mesh centred at origin. Used for Earth, sun,
 *  generic celestial bodies. */
export function sphereMesh(options: SphereMeshOptions): MeshData {
  const a = options.radius ?? WGS84_A;
  const c = options.polarRadius ?? WGS84_C;
  const latBands = Math.max(2, options.latitudeBands ?? 64);
  const lonBands = Math.max(3, options.longitudeBands ?? 96);

  const vertexCount = (latBands + 1) * (lonBands + 1);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  let p = 0;
  for (let lat = 0; lat <= latBands; lat++) {
    const theta = (lat * Math.PI) / latBands;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let lon = 0; lon <= lonBands; lon++) {
      const phi = (lon * 2 * Math.PI) / lonBands;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const x = cosP * sinT;
      const y = sinP * sinT;
      const z = cosT;
      positions[p * 3] = x * a;
      positions[p * 3 + 1] = y * a;
      positions[p * 3 + 2] = z * c;
      normals[p * 3] = x;
      normals[p * 3 + 1] = y;
      normals[p * 3 + 2] = z;
      p++;
    }
  }

  const indexCount = latBands * lonBands * 6;
  const indices =
    indexCount < 65535 ? new Uint16Array(indexCount) : new Uint32Array(indexCount);
  let i = 0;
  for (let lat = 0; lat < latBands; lat++) {
    for (let lon = 0; lon < lonBands; lon++) {
      const a0 = lat * (lonBands + 1) + lon;
      const b0 = a0 + lonBands + 1;
      indices[i++] = a0;
      indices[i++] = b0;
      indices[i++] = a0 + 1;
      indices[i++] = b0;
      indices[i++] = b0 + 1;
      indices[i++] = a0 + 1;
    }
  }
  return {
    id: options.id,
    positions,
    normals,
    indices,
    kind: 'triangle-list',
  };
}

/** Build a great-circle polyline between two geodetic points with
 *  optional intermediate waypoints. Returns line-list mesh data
 *  (positions only). Each segment carries the "next" vertex so the
 *  LINE_SHADER can draw billboarded ribbons. */
export function polylineMesh(
  id: string,
  points: ReadonlyArray<Vec3>,
): MeshData {
  const segments = Math.max(0, points.length - 1);
  const positions = new Float32Array(points.length * 3);
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    positions[i * 3] = p[0];
    positions[i * 3 + 1] = p[1];
    positions[i * 3 + 2] = p[2];
  }
  // We emit segments as point-pairs; the renderer will use the "next"
  // attribute supplied by the LINE_SHADER. For E1 we keep indices
  // trivial and rely on drawArrays in the renderer.
  void segments;
  return {
    id,
    positions,
    indices: new Uint16Array(0),
    kind: 'line-list',
  };
}

/** Build a points mesh from a list of ECEF positions. */
export function pointsMesh(
  id: string,
  points: ReadonlyArray<Vec3>,
  sizes: ReadonlyArray<number>,
  colors: ReadonlyArray<readonly [number, number, number]>,
): MeshData {
  const n = points.length;
  const positions = new Float32Array(n * 3);
  const aSize = new Float32Array(n);
  const aColor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    positions[i * 3] = points[i][0];
    positions[i * 3 + 1] = points[i][1];
    positions[i * 3 + 2] = points[i][2];
    aSize[i] = sizes[i] ?? 8;
    aColor[i * 3] = colors[i]?.[0] ?? 1;
    aColor[i * 3 + 1] = colors[i]?.[1] ?? 1;
    aColor[i * 3 + 2] = colors[i]?.[2] ?? 1;
  }
  return {
    id,
    positions,
    indices: new Uint16Array(0),
    kind: 'points',
  };
}
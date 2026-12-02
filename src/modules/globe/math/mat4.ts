/**
 * 4×4 matrix math — column-major, OpenGL/WebGL convention.
 *
 * Stored as a flat `Float32Array` of length 16. All constructors
 * and mutators accept an optional target buffer to avoid GC churn
 * in the render loop.
 */

import type { Vec3 } from './vec3';

export type Mat4 = Float32Array;

export function mat4(): Mat4 {
  return new Float32Array(16);
}

export function identity(out: Mat4 = mat4()): Mat4 {
  out[0] = 1; out[1] = 0; out[2] = 0; out[3] = 0;
  out[4] = 0; out[5] = 1; out[6] = 0; out[7] = 0;
  out[8] = 0; out[9] = 0; out[10] = 1; out[11] = 0;
  out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
  return out;
}

export function copy(out: Mat4, src: Mat4): Mat4 {
  for (let i = 0; i < 16; i++) out[i] = src[i];
  return out;
}

export function perspective(
  out: Mat4,
  fovYRadians: number,
  aspect: number,
  near: number,
  far: number,
): Mat4 {
  const f = 1 / Math.tan(fovYRadians / 2);
  const nf = 1 / (near - far);
  out[0] = f / aspect; out[1] = 0;  out[2] = 0;                       out[3] = 0;
  out[4] = 0;          out[5] = f;  out[6] = 0;                       out[7] = 0;
  out[8] = 0;          out[9] = 0;  out[10] = (far + near) * nf;      out[11] = -1;
  out[12] = 0;         out[13] = 0; out[14] = 2 * far * near * nf;   out[15] = 0;
  return out;
}

export function lookAt(
  out: Mat4,
  eye: Vec3,
  target: Vec3,
  up: Vec3,
): Mat4 {
  const ex = eye[0], ey = eye[1], ez = eye[2];
  let zx = ex - target[0], zy = ey - target[1], zz = ez - target[2];
  let zl = Math.hypot(zx, zy, zz);
  if (zl === 0) { zx = 0; zy = 0; zz = 1; zl = 1; }
  zx /= zl; zy /= zl; zz /= zl;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  let xl = Math.hypot(xx, xy, xz);
  if (xl === 0) { xx = 1; xy = 0; xz = 0; xl = 1; }
  xx /= xl; xy /= xl; xz /= xl;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = -zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = -zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = -zz; out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = (zx * ex + zy * ey + zz * ez);
  out[15] = 1;
  return out;
}

export function multiply(out: Mat4, a: Mat4, b: Mat4): Mat4 {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  let b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
  out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
  out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
  out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
  out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
  out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
  out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
  out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
  out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
  out[8]  = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
  out[9]  = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
  out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
  out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
  out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
  out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
  out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
  out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  return out;
}

/** Extract translation component (m[12..14]) as a fresh Vec3. */
export function translation(m: Mat4): Vec3 {
  return [m[12], m[13], m[14]];
}

/** Build a translation matrix. */
export function fromTranslation(out: Mat4, t: Vec3): Mat4 {
  identity(out);
  out[12] = t[0]; out[13] = t[1]; out[14] = t[2];
  return out;
}

/** Build a scale matrix. */
export function fromScaling(out: Mat4, s: Vec3): Mat4 {
  identity(out);
  out[0] = s[0]; out[5] = s[1]; out[10] = s[2];
  return out;
}

/** Build a rotation matrix from a quaternion (xyzw order). */
export function fromQuat(out: Mat4, q: readonly [number, number, number, number]): Mat4 {
  const [x, y, z, w] = q;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;
  out[0] = 1 - 2 * (yy + zz); out[1] = 2 * (xy + wz);     out[2] = 2 * (xz - wy);     out[3] = 0;
  out[4] = 2 * (xy - wz);     out[5] = 1 - 2 * (xx + zz); out[6] = 2 * (yz + wx);     out[7] = 0;
  out[8] = 2 * (xz + wy);     out[9] = 2 * (yz - wx);     out[10] = 1 - 2 * (xx + yy); out[11] = 0;
  out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
  return out;
}

export function invert(out: Mat4, src: Mat4): Mat4 | null {
  const a00 = src[0],  a01 = src[1],  a02 = src[2],  a03 = src[3];
  const a10 = src[4],  a11 = src[5],  a12 = src[6],  a13 = src[7];
  const a20 = src[8],  a21 = src[9],  a22 = src[10], a23 = src[11];
  const a30 = src[12], a31 = src[13], a32 = src[14], a33 = src[15];
  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (det === 0) return null;
  det = 1.0 / det;
  out[0]  = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1]  = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2]  = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3]  = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4]  = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5]  = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6]  = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7]  = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8]  = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9]  = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

/**
 * Math utilities barrel.
 *
 * Re-exports from sibling files. Where two siblings export a name
 * with the same spelling (e.g. `identity`, `multiply`, `normalize`),
 * we rename one to avoid clobbering.
 *
 * The mat4 / vec3 / quat siblings stay domain-pure and free of
 * cross-imports.
 */

import * as vec3Module from './vec3';
import * as mat4Module from './mat4';
import * as quatModule from './quat';

export { vec3Module as vec3 };
export { mat4Module as mat4 };
export { quatModule as quat };

// Re-export individual helpers for the small set that callers
// routinely reach for without namespacing. Where multiple siblings
// export a same-name helper, we prefer the scalar/vec3 version.
export {
  add,
  sub,
  scale,
  dot,
  cross,
  length,
  lengthSq,
  normalize as normalizeVec3,
  lerp,
  distance,
} from './vec3';

export {
  type Mat4,
  copy,
  identity as identityMatrix,
  perspective,
  lookAt,
  multiply as multiplyMatrix,
  invert as invertMatrix,
  translation,
  fromTranslation,
  fromScaling,
  fromQuat,
} from './mat4';

export {
  type Quat,
  identity as identityQuat,
  normalize as normalizeQuat,
  multiply as multiplyQuat,
  fromAxisAngle,
  slerp,
} from './quat';
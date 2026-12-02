/**
 * ShaderSource — GLSL ES 3.00 strings for the engine's built-in
 * materials. Phase E2 will move these to .vert/.frag files loaded
 * by the resource manager; for now we ship the sources inline so
 * the engine has zero asset dependencies.
 *
 * Each material exposes `vertex` and `fragment` shader sources and
 * the uniform names it expects (validated at link time by the
 * ShaderProgram wrapper).
 */

export interface ShaderSource {
  readonly id: string;
  readonly vertex: string;
  readonly fragment: string;
  readonly uniforms: ReadonlyArray<string>;
  readonly attributes: ReadonlyArray<string>;
}

/** A "solid colour" material — drives the Earth surface demo. */
export const SOLID_COLOR_SHADER: ShaderSource = {
  id: 'argus.globe.solid-color',
  attributes: ['aPosition'],
  uniforms: ['uModel', 'uViewProjection', 'uColor'],
  vertex: `#version 300 es
precision highp float;
in vec3 aPosition;
uniform mat4 uModel;
uniform mat4 uViewProjection;
void main() {
  gl_Position = uViewProjection * uModel * vec4(aPosition, 1.0);
}
`,
  fragment: `#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 fragColor;
void main() {
  fragColor = vec4(uColor, 1.0);
}
`,
};

/** Lambertian diffuse with directional sun — used by the lit sphere. */
export const LAMBERT_SHADER: ShaderSource = {
  id: 'argus.globe.lambert',
  attributes: ['aPosition', 'aNormal'],
  uniforms: [
    'uModel',
    'uViewProjection',
    'uBaseColor',
    'uSunDirectionEcef',
    'uAmbientColor',
    'uAmbientIntensity',
    'uSunIntensity',
  ],
  vertex: `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
uniform mat4 uModel;
uniform mat4 uViewProjection;
out vec3 vNormalEcef;
out vec3 vPositionEcef;
void main() {
  vec4 worldPos = uModel * vec4(aPosition, 1.0);
  vPositionEcef = worldPos.xyz;
  // Upper-3x3 of uModel assumed orthonormal; good enough for a unit-scaled Earth.
  vNormalEcef = mat3(uModel) * aNormal;
  gl_Position = uViewProjection * worldPos;
}
`,
  fragment: `#version 300 es
precision highp float;
in vec3 vNormalEcef;
in vec3 vPositionEcef;
uniform vec3 uBaseColor;
uniform vec3 uSunDirectionEcef;
uniform vec3 uAmbientColor;
uniform float uAmbientIntensity;
uniform float uSunIntensity;
out vec4 fragColor;
void main() {
  vec3 n = normalize(vNormalEcef);
  float nDotL = max(dot(n, normalize(uSunDirectionEcef)), 0.0);
  vec3 diffuse = uBaseColor * nDotL * uSunIntensity;
  vec3 ambient = uBaseColor * uAmbientColor * uAmbientIntensity;
  fragColor = vec4(diffuse + ambient, 1.0);
}
`,
};

/** Lines (used for ground tracks, mission routes). */
export const LINE_SHADER: ShaderSource = {
  id: 'argus.globe.line',
  attributes: ['aPosition', 'aNext'],
  uniforms: ['uViewProjection', 'uColor', 'uThicknessPx', 'uViewport'],
  vertex: `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNext;
uniform mat4 uViewProjection;
uniform vec2 uViewport;
uniform float uThicknessPx;
out vec2 vDir;
out float vDist;
void main() {
  vec4 p0 = uViewProjection * vec4(aPosition, 1.0);
  vec4 p1 = uViewProjection * vec4(aNext, 1.0);
  vec2 s0 = p0.xy / p0.w * 0.5 * uViewport;
  vec2 s1 = p1.xy / p1.w * 0.5 * uViewport;
  vec2 dir = normalize((s1 - s0) + vec2(1e-6, 0.0));
  vec2 nrm = vec2(-dir.y, dir.x) * uThicknessPx;
  vec4 outPos = p0 + vec4(nrm / (0.5 * uViewport) * p0.w, 0.0, 0.0);
  gl_Position = outPos;
  vDir = dir;
  vDist = 0.0;
}
`,
  fragment: `#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 fragColor;
void main() {
  fragColor = vec4(uColor, 1.0);
}
`,
};

/** Points / sprites — used for satellite dots, aircraft glyphs, etc. */
export const POINT_SHADER: ShaderSource = {
  id: 'argus.globe.point',
  attributes: ['aPosition', 'aSize', 'aColor'],
  uniforms: ['uViewProjection', 'uViewport'],
  vertex: `#version 300 es
precision highp float;
in vec3 aPosition;
in float aSize;
in vec3 aColor;
uniform mat4 uViewProjection;
uniform vec2 uViewport;
out vec3 vColor;
void main() {
  vec4 pos = uViewProjection * vec4(aPosition, 1.0);
  gl_Position = pos;
  gl_PointSize = clamp(aSize, 1.0, 64.0);
  vColor = aColor;
}
`,
  fragment: `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 fragColor;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float r = length(c);
  float alpha = smoothstep(0.5, 0.45, r);
  fragColor = vec4(vColor, alpha);
}
`,
};

export const BUILT_IN_SHADERS: ReadonlyArray<ShaderSource> = [
  SOLID_COLOR_SHADER,
  LAMBERT_SHADER,
  LINE_SHADER,
  POINT_SHADER,
];
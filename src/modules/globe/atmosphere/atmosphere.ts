/**
 * Atmosphere — the visual glow halo around the planet.
 *
 * Phase E1 ships a *procedural* atmosphere using a simple shell
 * with a fresnel falloff shader. Phase E2 will upgrade this to a
 * physically-based Preetham/Hosek-Wilkie scattering model.
 *
 * The atmosphere is its own renderable attached to the
 * 'atmosphere' layer; it back-face culls so the shell is only
 * visible from outside the planet.
 */

import type { ShaderSource } from '../rendering/shaders';
import { asRenderableId } from '../types/ids';
import type { Renderable, RenderContext, RenderableDescriptor, RenderDrawCall } from '../types/renderable';
import { sphereMesh } from '../rendering/mesh-generators';

export const ATMOSPHERE_SHADER: ShaderSource = {
  id: 'argus.globe.atmosphere',
  attributes: ['aPosition', 'aNormal'],
  uniforms: [
    'uModel',
    'uViewProjection',
    'uCameraPositionEcef',
    'uAtmosphereRadius',
    'uPlanetRadius',
    'uSunDirectionEcef',
    'uRayleighStrength',
    'uMieStrength',
  ],
  vertex: `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
uniform mat4 uModel;
uniform mat4 uViewProjection;
out vec3 vNormalEcef;
out vec3 vWorldPosEcef;
void main() {
  vec4 worldPos = uModel * vec4(aPosition, 1.0);
  vWorldPosEcef = worldPos.xyz;
  vNormalEcef = mat3(uModel) * aNormal;
  gl_Position = uViewProjection * worldPos;
}
`,
  fragment: `#version 300 es
precision highp float;
in vec3 vNormalEcef;
in vec3 vWorldPosEcef;
uniform vec3 uCameraPositionEcef;
uniform float uAtmosphereRadius;
uniform float uPlanetRadius;
uniform vec3 uSunDirectionEcef;
uniform float uRayleighStrength;
uniform float uMieStrength;
out vec4 fragColor;
void main() {
  vec3 V = normalize(uCameraPositionEcef - vWorldPosEcef);
  vec3 N = normalize(vNormalEcef);
  // Fresnel — strongest at glancing angles.
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.0);
  float lit = max(dot(N, normalize(uSunDirectionEcef)), 0.0);
  // Day-side brightness, fades to a dim blue on the night side.
  float dayMix = smoothstep(-0.15, 0.4, dot(N, normalize(uSunDirectionEcef)));
  vec3 dayColor = vec3(0.30, 0.55, 0.95);
  vec3 nightColor = vec3(0.02, 0.04, 0.10);
  vec3 atmoColor = mix(nightColor, dayColor, dayMix);
  float density = smoothstep(uPlanetRadius, uAtmosphereRadius, length(vWorldPosEcef));
  float alpha = fresnel * density * (uRayleighStrength + uMieStrength * lit);
  fragColor = vec4(atmoColor, clamp(alpha, 0.0, 0.85));
}
`,
};

export interface AtmosphereOptions {
  readonly planetRadius: number;
  readonly shellRadius: number;
  readonly latitudeBands?: number;
  readonly longitudeBands?: number;
  readonly rayleighStrength?: number;
  readonly mieStrength?: number;
}

export class AtmosphereRenderable implements Renderable {
  public readonly descriptor: RenderableDescriptor;
  private readonly shellRadius: number;
  private readonly latitudeBands: number;
  private readonly longitudeBands: number;

  public constructor(options: AtmosphereOptions) {
    this.shellRadius = options.shellRadius;
    this.latitudeBands = options.latitudeBands ?? 32;
    this.longitudeBands = options.longitudeBands ?? 48;
    this.descriptor = {
      id: asRenderableId('argus.globe.atmosphere.shell'),
      displayName: 'Atmosphere Shell',
      boundsEcef: {
        min: [-this.shellRadius, -this.shellRadius, -this.shellRadius],
        max: [this.shellRadius, this.shellRadius, this.shellRadius],
      },
    };
  }

  public mesh(): import('../rendering/mesh-generators').MeshData {
    return sphereMesh({
      id: 'argus.globe.atmosphere.mesh',
      radius: this.shellRadius,
      polarRadius: this.shellRadius,
      latitudeBands: this.latitudeBands,
      longitudeBands: this.longitudeBands,
    });
  }

  public update(_ctx: RenderContext): void {
    // Atmosphere doesn't update over time.
  }

  public draw(_ctx: RenderContext): ReadonlyArray<RenderDrawCall> {
    const identity = new Float32Array(16);
    identity[0] = 1; identity[5] = 1; identity[10] = 1; identity[15] = 1;
    return [
      {
        meshId: 'argus.globe.atmosphere.mesh',
        materialId: ATMOSPHERE_SHADER.id,
        matrix: identity,
        sortKey: 50,
      },
    ];
  }

  public dispose(): void {
    // Mesh cleanup happens via the renderer's cache.
  }
}
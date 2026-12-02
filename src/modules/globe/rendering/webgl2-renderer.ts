/**
 * WebGL2Renderer — the engine's GPU backend.
 *
 * Owns:
 *   - the WebGL2 context
 *   - shader compilation + linking (cached by source id)
 *   - mesh upload + VAO caching (cached by mesh id)
 *   - per-frame draw orchestration
 *   - viewport / DPR / resize handling
 *
 * The renderer is intentionally *dumb* — it draws whatever the
 * EarthEngine feeds it. Culling, sort order, and which draw calls
 * to issue live in `EarthEngine.frame()`. The renderer is a pure
 * GPU adapter with no business logic.
 */

import type { Mat4 } from '../math/mat4';
import type { Vec3 } from '../math/vec3';
import { identity } from '../math/mat4';
import { BUILT_IN_SHADERS } from './shaders';
import type { ShaderSource } from './shaders';
import { ResourceCache } from '../utilities/resource-cache';
import type { Cacheable } from '../utilities/resource-cache';
import { clamp } from '../utilities/clamp';

export interface DrawCall {
  readonly materialId: string;
  readonly meshId: string;
  readonly model: Mat4;
  readonly uniforms: ReadonlyMap<string, number | readonly [number, number, number] | Mat4>;
  /** Render order — lower drawn first. Ties broken by material id. */
  readonly sortKey: number;
}

export interface RenderInputs {
  readonly clearColor: readonly [number, number, number, number];
  readonly view: Mat4;
  readonly projection: Mat4;
  readonly viewProjection: Mat4;
  readonly cameraPositionEcef: Vec3;
  readonly sunDirectionEcef: Vec3;
  readonly ambientColor: readonly [number, number, number];
  readonly ambientIntensity: number;
  readonly sunIntensity: number;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly devicePixelRatio: number;
  readonly draws: ReadonlyArray<DrawCall>;
}

interface CompiledProgram {
  readonly id: string;
  readonly program: WebGLProgram;
  readonly uniformLocations: Map<string, WebGLUniformLocation | null>;
  readonly attributeLocations: Map<string, number>;
}

interface UploadedMesh {
  readonly id: string;
  readonly vao: WebGLVertexArrayObject;
  readonly indexCount: number;
  readonly indexType: number;
  readonly kind: 'triangle-list' | 'line-list' | 'points';
  size: number; // approx GPU bytes for the cache.
}

interface MeshCacheable extends Cacheable {
  readonly mesh: UploadedMesh;
}

const INDEX_TYPE_U16 = 0x1403; // gl.UNSIGNED_SHORT
const INDEX_TYPE_U32 = 0x1405; // gl.UNSIGNED_INT

export class WebGL2Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly programs = new Map<string, CompiledProgram>();
  private readonly meshCache: ResourceCache<MeshCacheable>;
  private readonly listenerEmitters = new Set<() => void>();
  private disposed = false;
  private lastWidth = 0;
  private lastHeight = 0;

  public constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('webgl2', {
      antialias: true,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
    });
    if (!ctx) {
      throw new Error('ARGUS Earth: WebGL2 is not available in this browser.');
    }
    this.gl = ctx;
    this.meshCache = new ResourceCache<MeshCacheable>({ maxBytes: 256 * 1024 * 1024 });
    this.initialise();
    for (const shader of BUILT_IN_SHADERS) {
      this.compileProgram(shader);
    }
  }

  // --------------------------------------------------------------------------
  // Compile-once shader programs
  // --------------------------------------------------------------------------

  private initialise(): void {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
  }

  private compileProgram(src: ShaderSource): CompiledProgram | undefined {
    const gl = this.gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, src.vertex);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, src.fragment);
    if (!vs || !fs) return undefined;
    const program = gl.createProgram();
    if (!program) return undefined;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      throw new Error(`Failed to link "${src.id}": ${info}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    const uniformLocations = new Map<string, WebGLUniformLocation | null>();
    for (const u of src.uniforms) {
      uniformLocations.set(u, gl.getUniformLocation(program, u));
    }
    const attributeLocations = new Map<string, number>();
    for (const a of src.attributes) {
      attributeLocations.set(a, gl.getAttribLocation(program, a));
    }
    const compiled: CompiledProgram = {
      id: src.id,
      program,
      uniformLocations,
      attributeLocations,
    };
    this.programs.set(src.id, compiled);
    return compiled;
  }

  private compileShader(type: GLenum, source: string): WebGLShader | undefined {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) return undefined;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile failed: ${info}`);
    }
    return shader;
  }

  public getProgram(id: string): CompiledProgram | undefined {
    return this.programs.get(id);
  }

  // --------------------------------------------------------------------------
  // Mesh upload (cached)
  // --------------------------------------------------------------------------

  public uploadMesh(mesh: import('./mesh-generators').MeshData): UploadedMesh | undefined {
    const cached = this.meshCache.get(mesh.id);
    if (cached) return cached.mesh;
    const gl = this.gl;
    const vao = gl.createVertexArray();
    if (!vao) return undefined;
    gl.bindVertexArray(vao);

    const positionBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    let byteSize = mesh.positions.byteLength;
    if (mesh.normals) {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      byteSize += mesh.normals.byteLength;
    }
    let indexCount = mesh.indices.length;
    let indexType: number = INDEX_TYPE_U16;
    if (mesh.indices instanceof Uint32Array || indexCount >= 65535) {
      indexType = INDEX_TYPE_U32;
    }
    const elementBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elementBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    byteSize += mesh.indices.byteLength;

    gl.bindVertexArray(null);
    const uploaded: UploadedMesh = {
      id: mesh.id,
      vao,
      indexCount,
      indexType,
      kind: mesh.kind,
      size: byteSize,
    };
    this.meshCache.acquire({
      key: mesh.id,
      mesh: uploaded,
      size: byteSize,
      dispose: () => {
        const g = this.gl;
        g.deleteVertexArray(uploaded.vao);
        // Buffers are owned by the VAO; deleting the VAO deletes them.
      },
    });
    return uploaded;
  }

  // --------------------------------------------------------------------------
  // Frame
  // --------------------------------------------------------------------------

  public render(inputs: RenderInputs): void {
    if (this.disposed) return;
    const gl = this.gl;
    const w = Math.max(1, Math.floor(inputs.viewport.width * inputs.devicePixelRatio));
    const h = Math.max(1, Math.floor(inputs.viewport.height * inputs.devicePixelRatio));
    if (w !== this.lastWidth || h !== this.lastHeight) {
      this.canvas.width = w;
      this.canvas.height = h;
      gl.viewport(0, 0, w, h);
      this.lastWidth = w;
      this.lastHeight = h;
    }
    const [r, g, b, a] = inputs.clearColor;
    gl.clearColor(clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1), clamp(a, 0, 1));
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Sort draws: lower sortKey first. Stable on ties via material id.
    const ordered = inputs.draws
      .map((d, i) => ({ d, i }))
      .sort((a, b) => {
        if (a.d.sortKey !== b.d.sortKey) return a.d.sortKey - b.d.sortKey;
        return a.d.materialId.localeCompare(b.d.materialId);
      });

    for (const { d } of ordered) {
      const program = this.programs.get(d.materialId);
      if (!program) continue;
      gl.useProgram(program.program);
      const mesh = this.findUploadedMesh(d.meshId);
      if (!mesh) continue;
      this.applyUniforms(program, d, inputs);
      gl.bindVertexArray(mesh.vao);
      switch (mesh.kind) {
        case 'triangle-list':
          gl.drawElements(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0);
          break;
        case 'line-list':
          gl.drawArrays(gl.LINES, 0, mesh.indexCount);
          break;
        case 'points':
          gl.drawArrays(gl.POINTS, 0, mesh.indexCount);
          break;
      }
    }
    gl.bindVertexArray(null);
    gl.useProgram(null);
  }

  private findUploadedMesh(id: string): UploadedMesh | undefined {
    const cached = this.meshCache.get(id);
    return cached?.mesh;
  }

  private applyUniforms(
    program: CompiledProgram,
    draw: DrawCall,
    inputs: RenderInputs,
  ): void {
    const gl = this.gl;
    const set = (name: string, value: number | readonly number[] | Mat4 | readonly [number, number, number]): void => {
      const loc = program.uniformLocations.get(name);
      if (loc === undefined || loc === null) return;
      if (Array.isArray(value) && (value as unknown as Mat4).length === 16) {
        gl.uniformMatrix4fv(loc, false, new Float32Array(value as ArrayLike<number>));
      } else if (Array.isArray(value) && value.length === 3) {
        gl.uniform3fv(loc, new Float32Array(value as ArrayLike<number>));
      } else if (Array.isArray(value) && value.length === 2) {
        gl.uniform2fv(loc, new Float32Array(value as ArrayLike<number>));
      } else if (Array.isArray(value) && value.length === 4) {
        gl.uniform4fv(loc, new Float32Array(value as ArrayLike<number>));
      } else if (typeof value === 'number') {
        gl.uniform1f(loc, value);
      }
    };

    set('uModel', draw.model);
    set('uView', inputs.view);
    set('uProjection', inputs.projection);
    set('uViewProjection', inputs.viewProjection);
    set('uCameraPositionEcef', inputs.cameraPositionEcef);

    // Lighting uniforms (lambert shader reads these).
    set('uSunDirectionEcef', inputs.sunDirectionEcef);
    set('uAmbientColor', inputs.ambientColor);
    set('uAmbientIntensity', inputs.ambientIntensity);
    set('uSunIntensity', inputs.sunIntensity);

    // Per-draw uniforms.
    for (const [k, v] of draw.uniforms) set(k, v);

    // Line-specific.
    if (program.id === 'argus.globe.line') {
      set('uViewport', [
        inputs.viewport.width * inputs.devicePixelRatio,
        inputs.viewport.height * inputs.devicePixelRatio,
      ] as const);
    }
  }

  // --------------------------------------------------------------------------
  // Resize / dispose
  // --------------------------------------------------------------------------

  public resize(): void {
    this.lastWidth = 0;
    this.lastHeight = 0;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    for (const p of this.programs.values()) {
      gl.deleteProgram(p.program);
    }
    this.programs.clear();
    this.meshCache.clear();
    this.listenerEmitters.clear();
  }

  public getContext(): WebGL2RenderingContext {
    return this.gl;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public get isDisposed(): boolean {
    return this.disposed;
  }

  /** An identity model matrix for renderer consumers. */
  public static identityMatrix(): Mat4 {
    return identity();
  }
}
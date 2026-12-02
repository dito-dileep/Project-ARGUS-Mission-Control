/**
 * @fileoverview GlobeRendererService.ts
 * @description Orchestrates rendering lifecycle through an abstract RendererInterface backend.
 */

import { asEventName } from '../ids';
import type { EventBus } from '../event-bus';
import type { DiagnosticsSnapshot } from '../diagnostics/types';
import type {
  RendererInterface,
  ViewState,
  ManagedObject,
  InitialViewConfig,
  CameraInfo,
  RendererPerformanceMetrics,
  SelectionCallbacks,
} from './RendererInterface';
import type { GlobeLayerId, GlobeLayerState, LightingConfig, PickResult } from './layer-types';

export class GlobeRendererService {
  private renderer: RendererInterface | null = null;
  private readonly rendererProvider: () => RendererInterface;
  private readonly containerElementId: string;
  private readonly bus: EventBus;

  public constructor(
    containerId: string,
    rendererProvider: () => RendererInterface,
    bus: EventBus,
  ) {
    this.containerElementId = containerId;
    this.rendererProvider = rendererProvider;
    this.bus = bus;
  }

  public getContainerId(): string {
    return this.containerElementId;
  }

  public getRendererName(): string {
    return this.renderer?.name ?? 'none';
  }

  public getRenderer(): RendererInterface | null {
    return this.renderer;
  }

  public async initializeView(initialConfig?: InitialViewConfig): Promise<void> {
    if (this.renderer) return;

    const renderer = this.rendererProvider();
    this.renderer = renderer;
    try {
      await renderer.mount(this.containerElementId, initialConfig);
      if (this.renderer !== renderer) return;

      this.bus.publish(asEventName('renderer:mounted'), {
        name: renderer.name,
        containerId: this.containerElementId,
      });
    } catch (error) {
      if (this.renderer !== renderer) return;
      this.renderer = null;
      throw error;
    }
  }

  public async updateView(targetState: ViewState, durationMs: number): Promise<void> {
    if (!this.renderer?.isReady()) return;
    await this.renderer.updateView(targetState, durationMs);
  }

  public addObject(object: ManagedObject, position?: readonly [number, number, number]): void {
    if (!this.renderer?.isReady()) return;
    this.renderer.addObject(object, position);
  }

  public removeObject(objectId: string): void {
    this.renderer?.removeObject(objectId);
  }

  public cleanupView(): void {
    if (!this.renderer) return;
    this.renderer.unmount();
    this.bus.publish(asEventName('renderer:unmounted'), {
      containerId: this.containerElementId,
    });
    this.renderer = null;
  }

  public handleResize(width: number, height: number): void {
    this.renderer?.resize(width, height);
  }

  public async reportPerformanceMetrics(): Promise<void> {
    if (!this.renderer?.isReady()) return;

    const metrics = await this.renderer.getPerformanceMetrics();
    const camera = this.renderer.getCameraInfo();
    const layers = this.renderer.listLayers().filter((l) => l.enabled);
    const payload: Partial<DiagnosticsSnapshot> & {
      rendererName?: string;
      activeObjects?: number;
      camera?: CameraInfo;
      enabledLayers?: ReadonlyArray<string>;
    } = {
      lastFps: Math.round(metrics.fps),
      avgFrameTimeMs: Number(metrics.frameTimeMs.toFixed(2)),
      rendererName: this.renderer.name,
      activeObjects: this.renderer.getActiveObjectCount(),
      camera,
      enabledLayers: layers.map((l) => l.id),
    };

    this.bus.publish(asEventName('diagnostics:renderer-metrics'), payload);
  }

  public getPerformanceMetrics(): Promise<RendererPerformanceMetrics> {
    if (!this.renderer?.isReady()) {
      return Promise.reject(new Error('Renderer not initialized.'));
    }
    return this.renderer.getPerformanceMetrics();
  }

  public getCameraInfo(): CameraInfo | undefined {
    return this.renderer?.getCameraInfo();
  }

  public getActiveObjectCount(): number {
    return this.renderer?.getActiveObjectCount() ?? 0;
  }

  public isReady(): boolean {
    return this.renderer?.isReady() ?? false;
  }

  public setLayerEnabled(layerId: GlobeLayerId, enabled: boolean): void {
    this.renderer?.setLayerEnabled(layerId, enabled);
  }

  public isLayerEnabled(layerId: GlobeLayerId): boolean {
    return this.renderer?.isLayerEnabled(layerId) ?? false;
  }

  public listLayers(): ReadonlyArray<GlobeLayerState> {
    return this.renderer?.listLayers() ?? [];
  }

  public setLighting(config: LightingConfig): void {
    this.renderer?.setLighting(config);
  }

  public setGridEnabled(enabled: boolean): void {
    this.renderer?.setGridEnabled(enabled);
  }

  public setAtmosphereEnabled(enabled: boolean): void {
    this.renderer?.setAtmosphereEnabled(enabled);
  }

  public setLabelsEnabled(enabled: boolean): void {
    this.renderer?.setLabelsEnabled(enabled);
  }

  public setSelectionCallbacks(callbacks: SelectionCallbacks): void {
    this.renderer?.setSelectionCallbacks(callbacks);
  }

  public setHighlightedObject(objectId: string | null): void {
    this.renderer?.setHighlightedObject(objectId);
  }

  public async reload(): Promise<void> {
    if (!this.renderer?.isReady()) return;
    await this.renderer.reload();
  }

  public onPick(callback: (result: PickResult | null) => void): () => void {
    if (!this.renderer) return () => {};
    return this.renderer.onPick(callback);
  }

  public onHover(callback: (result: PickResult | null) => void): () => void {
    if (!this.renderer) return () => {};
    return this.renderer.onHover(callback);
  }
}

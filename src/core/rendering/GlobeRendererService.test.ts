import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../event-bus/event-bus';
import type { RendererInterface } from './RendererInterface';
import { GlobeRendererService } from './GlobeRendererService';

function createRenderer(mount: RendererInterface['mount']): RendererInterface {
  return {
    name: 'Test renderer',
    mount,
    unmount: vi.fn(),
    resize: vi.fn(),
    updateView: vi.fn(),
    addObject: vi.fn(),
    removeObject: vi.fn(),
    setImagerySource: vi.fn(),
    getPerformanceMetrics: vi.fn(async () => ({ fps: 60, frameTimeMs: 16.67 })),
    getCameraInfo: vi.fn(),
    getActiveObjectCount: vi.fn(() => 0),
    isReady: vi.fn(() => false),
    setLayerEnabled: vi.fn(),
    isLayerEnabled: vi.fn(() => false),
    listLayers: vi.fn(() => []),
    setLighting: vi.fn(),
    setGridEnabled: vi.fn(),
    setAtmosphereEnabled: vi.fn(),
    setLabelsEnabled: vi.fn(),
    setSelectionCallbacks: vi.fn(),
    setHighlightedObject: vi.fn(),
    reload: vi.fn(),
    onPick: vi.fn(() => () => undefined),
    onHover: vi.fn(() => () => undefined),
  };
}

describe('GlobeRendererService', () => {
  it('does not publish a completed mount after cleanup cancels initialization', async () => {
    let rejectMount: (error: Error) => void = () => undefined;
    const renderer = createRenderer(() => new Promise<void>((_resolve, reject) => {
      rejectMount = reject;
    }));
    const bus = new EventBus();
    const mounted = vi.fn();
    bus.subscribe('renderer:mounted', mounted);
    const service = new GlobeRendererService('globe', () => renderer, bus);

    const initialization = service.initializeView();
    service.cleanupView();
    rejectMount(new Error('Renderer mount was cancelled.'));

    await expect(initialization).resolves.toBeUndefined();
    expect(renderer.unmount).toHaveBeenCalledOnce();
    expect(mounted).not.toHaveBeenCalled();
    expect(service.getRenderer()).toBeNull();
  });

  it('propagates mount failures while the renderer is still attached', async () => {
    const error = new Error('Renderer could not initialize.');
    const renderer = createRenderer(() => Promise.reject(error));
    const service = new GlobeRendererService('globe', () => renderer, new EventBus());

    await expect(service.initializeView()).rejects.toBe(error);
    expect(service.getRenderer()).toBeNull();
  });
});

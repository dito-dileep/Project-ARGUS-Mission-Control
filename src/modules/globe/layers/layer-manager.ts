/**
 * LayerManager — owns the ordered list of layers and their enable
 * state. The renderer reads the active layer order to dispatch draw
 * calls. Module plugins register layers at boot via the public API.
 *
 * Invariants:
 *   - Every layer has a unique id.
 *   - Order is a non-negative integer. Ties broken by id ascending.
 *   - Disabling a layer is purely visual — its renderables remain
 *     attached so re-enabling doesn't drop work.
 */

import { asLayerId } from '../types/ids';
import type { LayerId, RenderableId } from '../types/ids';
import type {
  Layer,
  LayerDescriptor,
  LayerListener,
  LayerListenerEvent,
} from '../types/layer';
import type { Renderable } from '../types/renderable';
import { Emitter } from '../utilities/emitter';

class LayerImpl implements Layer {
  public readonly descriptor: LayerDescriptor;
  public enabled: boolean;
  public order: number;
  private readonly renderables = new Map<RenderableId, Renderable>();
  private readonly owner: LayerManager;

  public constructor(owner: LayerManager, descriptor: LayerDescriptor) {
    this.owner = owner;
    this.descriptor = descriptor;
    this.order = descriptor.order ?? 0;
    this.enabled = descriptor.defaultEnabled ?? true;
  }

  public attach(renderable: Renderable): void {
    this.renderables.set(renderable.descriptor.id, renderable);
    try {
      renderable.initialize?.();
    } catch (cause) {
      this.owner.notifyError(`layer:${this.descriptor.id}:initialize`, String(cause));
    }
    this.owner.notifyAttached(this.descriptor.id, renderable.descriptor.id);
  }

  public detach(id: string): void {
    const r = this.renderables.get(id as RenderableId);
    if (!r) return;
    this.renderables.delete(id as RenderableId);
    try {
      r.dispose();
    } catch (cause) {
      this.owner.notifyError(`layer:${this.descriptor.id}:dispose`, String(cause));
    }
    this.owner.notifyDetached(this.descriptor.id, r.descriptor.id);
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    this.owner.notifyEnabled(this.descriptor.id, enabled);
  }

  public setOrder(order: number): void {
    if (this.order === order) return;
    this.order = order;
    this.owner.notifyReordered();
  }

  public getRenderables(): ReadonlyArray<Renderable> {
    return Array.from(this.renderables.values());
  }
}

export class LayerManager {
  private readonly layers = new Map<LayerId, LayerImpl>();
  private readonly emitter = new Emitter<LayerListenerEvent>();
  private readonly errorListeners = new Set<(where: string, message: string) => void>();

  public register(descriptor: LayerDescriptor): Layer {
    if (this.layers.has(descriptor.id)) {
      throw new Error(`Layer "${descriptor.id}" is already registered.`);
    }
    const layer = new LayerImpl(this, descriptor);
    this.layers.set(descriptor.id, layer);
    this.notifyReordered();
    return layer;
  }

  public unregister(id: LayerId): void {
    const layer = this.layers.get(id);
    if (!layer) return;
    for (const r of layer.getRenderables()) {
      try {
        r.dispose();
      } catch (cause) {
        this.notifyError(`layer:${id}:dispose`, String(cause));
      }
    }
    this.layers.delete(id);
    this.notifyReordered();
  }

  public get(id: LayerId): Layer | undefined {
    return this.layers.get(id);
  }

  public list(): ReadonlyArray<Layer> {
    return Array.from(this.layers.values());
  }

  /** Returns layers sorted by (order asc, id asc). Disabled layers
   *  are returned last so callers can skip them if they want. */
  public ordered(activeOnly: boolean = false): ReadonlyArray<Layer> {
    const list = Array.from(this.layers.values()).filter((l) => !activeOnly || l.enabled);
    return list.sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.descriptor.id.localeCompare(b.descriptor.id);
    });
  }

  public setEnabled(id: LayerId, enabled: boolean): void {
    const layer = this.layers.get(id);
    if (!layer) return;
    layer.setEnabled(enabled);
  }

  public setOrder(id: LayerId, order: number): void {
    const layer = this.layers.get(id);
    if (!layer) return;
    layer.setOrder(order);
  }

  public attach(id: LayerId, renderable: Renderable): void {
    const layer = this.layers.get(id);
    if (!layer) {
      throw new Error(`Cannot attach renderable to unknown layer "${id}".`);
    }
    layer.attach(renderable);
  }

  public detach(id: LayerId, renderableId: RenderableId): void {
    const layer = this.layers.get(id);
    if (!layer) return;
    layer.detach(renderableId);
  }

  // --------------------------------------------------------------------------
  // Subscriptions
  // --------------------------------------------------------------------------

  public on(listener: LayerListener): () => void {
    return this.emitter.on(listener);
  }

  public onError(listener: (where: string, message: string) => void): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  public notifyError(where: string, message: string): void {
    for (const l of Array.from(this.errorListeners)) {
      try {
        l(where, message);
      } catch {
        /* swallow */
      }
    }
  }

  // --------------------------------------------------------------------------
  // Helpers exposed to LayerImpl
  // --------------------------------------------------------------------------

  public notifyEnabled(id: LayerId, enabled: boolean): void {
    this.emitter.emit(enabled
      ? { kind: 'enabled', id }
      : { kind: 'disabled', id });
  }

  public notifyAttached(id: LayerId, renderableId: string): void {
    this.emitter.emit({ kind: 'attached', id, renderableId });
  }

  public notifyDetached(id: LayerId, renderableId: string): void {
    this.emitter.emit({ kind: 'detached', id, renderableId });
  }

  public notifyReordered(): void {
    const order = this.ordered().map((l) => l.descriptor.id);
    this.emitter.emit({ kind: 'reordered', order });
  }
}

export { asLayerId };
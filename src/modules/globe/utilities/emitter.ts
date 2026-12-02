/**
 * Tiny event emitter for engine-internal pub/sub.
 *
 * The core EventBus is the right channel for cross-plugin events.
 * This emitter is for engine-internal plumbing (frame scheduler,
 * layer manager) where the event never needs to leave the module.
 */

export type Listener<T> = (value: T) => void;

export class Emitter<T> {
  private readonly listeners = new Set<Listener<T>>();

  public on(listener: Listener<T>): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public emit(value: T): void {
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(value);
      } catch {
        /* swallow */
      }
    }
  }

  public clear(): void {
    this.listeners.clear();
  }

  public get listenerCount(): number {
    return this.listeners.size;
  }
}
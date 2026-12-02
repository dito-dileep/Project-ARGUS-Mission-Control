/**
 * FrameScheduler — drives `requestAnimationFrame` for the engine.
 *
 * Why centralise? Multiple modules (Globe, satellite tracking,
 * aircraft animation, atmosphere shader time) need the same time
 * source. Reading `performance.now()` independently invites drift
 * and double-renders.
 *
 * The scheduler emits `frame` events with `deltaSeconds` and
 * `timeSeconds`. Subscribers are notified in registration order.
 * Use the `dispose()` returned from `onFrame` to unsubscribe.
 */

export interface FrameEvent {
  readonly timeSeconds: number;
  readonly deltaSeconds: number;
  readonly frameNumber: number;
}

export type FrameListener = (event: FrameEvent) => void;

export interface FrameSchedulerOptions {
  /** Optional clock source — defaults to performance.now(). */
  readonly now?: () => number;
}

export class FrameScheduler {
  private readonly listeners = new Set<FrameListener>();
  private rafHandle: number | null = null;
  private lastTimestamp = 0;
  private startTimestamp = 0;
  private frameNumber = 0;
  private running = false;
  private readonly now: () => number;

  public constructor(options: FrameSchedulerOptions = {}) {
    this.now = options.now ?? (() => performance.now());
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.startTimestamp = this.now();
    this.lastTimestamp = this.startTimestamp;
    this.frameNumber = 0;
    this.tick();
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.rafHandle !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafHandle);
    }
    this.rafHandle = null;
  }

  public onFrame(listener: FrameListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public get isRunning(): boolean {
    return this.running;
  }

  public get currentTimeSeconds(): number {
    if (this.startTimestamp === 0) return 0;
    return (this.now() - this.startTimestamp) / 1000;
  }

  private tick(): void {
    if (!this.running) return;
    if (typeof requestAnimationFrame === 'undefined') {
      // SSR / test path — manual step.
      return;
    }
    this.rafHandle = requestAnimationFrame(() => {
      const now = this.now();
      const delta = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      this.frameNumber += 1;
      const event: FrameEvent = {
        timeSeconds: (now - this.startTimestamp) / 1000,
        deltaSeconds: Math.min(delta, 0.25), // clamp huge gaps from tab-restore.
        frameNumber: this.frameNumber,
      };
      for (const listener of Array.from(this.listeners)) {
        try {
          listener(event);
        } catch {
          /* swallow — one listener must not poison the rest. */
        }
      }
      this.tick();
    });
  }
}
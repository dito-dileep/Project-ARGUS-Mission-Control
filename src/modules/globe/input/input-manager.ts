/**
 * InputManager — pointer + wheel + keyboard → camera commands.
 *
 * Inputs are *raw*; the controller decides what they mean. The
 * manager only collects events and dispatches them as semantic
 * intents (`orbit`, `pan`, `zoom`, `cancel`).
 *
 * The manager is renderer-agnostic: it binds to a target DOM
 * element (the canvas), reads `PointerEvent` / `WheelEvent` /
 * `KeyboardEvent`, and emits high-level intents. Future phases can
 * swap touch / gamepad / XR input without touching the camera.
 */

export type InputIntent =
  | { readonly kind: 'orbit'; readonly deltaHeadingRadians: number; readonly deltaPitchRadians: number }
  | { readonly kind: 'pan'; readonly deltaEcef: readonly [number, number, number] }
  | { readonly kind: 'zoom'; readonly deltaMeters: number }
  | { readonly kind: 'cancel-transition' }
  | { readonly kind: 'pick'; readonly ndcX: number; readonly ndcY: number; readonly button: number }
  | { readonly kind: 'hover'; readonly ndcX: number; readonly ndcY: number }
  | { readonly kind: 'context'; readonly ndcX: number; readonly ndcY: number; readonly button: number };

export type InputListener = (intent: InputIntent) => void;

export interface InputManagerOptions {
  /** DOM element receiving pointer / wheel / keyboard events. */
  readonly target: HTMLElement;
  /** Pixels per radian for pointer-driven orbit. Defaults to 250. */
  readonly pixelsPerRadian?: number;
  /** Meters per wheel "click". Defaults to 50_000. */
  readonly metersPerWheelTick?: number;
  /** Sensitivity multiplier for shift-modified orbit (precision). */
  readonly precisionMultiplier?: number;
}

const DEFAULT_PIXELS_PER_RADIAN = 250;
const DEFAULT_METERS_PER_TICK = 50_000;
const DEFAULT_PRECISION_MULT = 0.25;

export class InputManager {
  private readonly target: HTMLElement;
  private readonly listeners = new Set<InputListener>();
  private readonly pixelsPerRadian: number;
  private readonly metersPerWheelTick: number;
  private readonly precisionMultiplier: number;

  private activePointer: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private bound = false;

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.activePointer !== null) return;
    this.activePointer = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    try {
      this.target.setPointerCapture(e.pointerId);
    } catch {
      /* not all browsers honour capture for every pointer type. */
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointer !== e.pointerId) {
      // Hover (no button pressed) — translate to NDC.
      const rect = this.target.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      this.emit({ kind: 'hover', ndcX, ndcY });
      return;
    }
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    const mult = e.shiftKey ? this.precisionMultiplier : 1;
    const dHeading = -dx / (this.pixelsPerRadian * mult);
    const dPitch = -dy / (this.pixelsPerRadian * mult);
    this.emit({ kind: 'orbit', deltaHeadingRadians: dHeading, deltaPitchRadians: dPitch });
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointer !== e.pointerId) return;
    const wasDrag = Math.hypot(e.clientX - this.lastX, e.clientY - this.lastY) > 4;
    this.activePointer = null;
    try {
      this.target.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (!wasDrag) {
      const rect = this.target.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      if (e.button === 2) {
        this.emit({ kind: 'context', ndcX, ndcY, button: 2 });
      } else {
        this.emit({ kind: 'pick', ndcX, ndcY, button: e.button });
      }
    }
  };

  private readonly handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const ticks = e.deltaY > 0 ? 1 : -1;
    this.emit({ kind: 'zoom', deltaMeters: ticks * this.metersPerWheelTick });
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      this.emit({ kind: 'cancel-transition' });
    }
  };

  public constructor(options: InputManagerOptions) {
    this.target = options.target;
    this.pixelsPerRadian = options.pixelsPerRadian ?? DEFAULT_PIXELS_PER_RADIAN;
    this.metersPerWheelTick = options.metersPerWheelTick ?? DEFAULT_METERS_PER_TICK;
    this.precisionMultiplier = options.precisionMultiplier ?? DEFAULT_PRECISION_MULT;
  }

  public bind(): void {
    if (this.bound) return;
    this.bound = true;
    this.target.addEventListener('pointerdown', this.handlePointerDown);
    this.target.addEventListener('pointermove', this.handlePointerMove);
    this.target.addEventListener('pointerup', this.handlePointerUp);
    this.target.addEventListener('pointercancel', this.handlePointerUp);
    this.target.addEventListener('wheel', this.handleWheel, { passive: false });
    this.target.addEventListener('contextmenu', this.handleContextMenu);
    this.target.addEventListener('keydown', this.handleKeyDown);
  }

  public unbind(): void {
    if (!this.bound) return;
    this.bound = false;
    this.target.removeEventListener('pointerdown', this.handlePointerDown);
    this.target.removeEventListener('pointermove', this.handlePointerMove);
    this.target.removeEventListener('pointerup', this.handlePointerUp);
    this.target.removeEventListener('pointercancel', this.handlePointerUp);
    this.target.removeEventListener('wheel', this.handleWheel);
    this.target.removeEventListener('contextmenu', this.handleContextMenu);
    this.target.removeEventListener('keydown', this.handleKeyDown);
  }

  public on(listener: InputListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Programmatic intent emission (used by tests + scripted cameras). */
  public emit(intent: InputIntent): void {
    for (const l of Array.from(this.listeners)) {
      try {
        l(intent);
      } catch {
        /* swallow */
      }
    }
  }
}
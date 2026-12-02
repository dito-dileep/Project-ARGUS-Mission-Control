/**
 * Easing functions for camera and UI transitions.
 *
 * All functions take `t ∈ [0, 1]` and return a value in [0, 1] for
 * standard curves. `clamp01` keeps callers honest.
 */

export function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** Linear — useful for raw inputs, never for UI. */
export function linear(t: number): number {
  return t;
}

/** Cubic ease-in-out — the safe default for camera moves. */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Ease-out — for "land" gestures. */
export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/** Ease-in — for "launch" gestures. */
export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

/** Quintic ease-in-out — feels closer to a real flythrough. */
export function easeInOutQuint(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2;
}

/**
 * Spring animation utilities — physics-based easing for JS-driven
 * motion. Uses requestAnimationFrame; avoids layout thrashing by
 * operating on numeric values only (consumers apply to transform/opacity).
 */

import { SPRING_CONFIG } from './tokens';

export interface SpringState {
  value: number;
  velocity: number;
}

export interface SpringOptions {
  readonly stiffness?: number;
  readonly damping?: number;
  readonly mass?: number;
  readonly precision?: number;
}

/**
 * Advance a spring simulation by `deltaMs` toward `target`.
 * Returns the new state; does not mutate the input.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  deltaMs: number,
  options: SpringOptions = {},
): SpringState {
  const { stiffness, damping, mass } = { ...SPRING_CONFIG.default, ...options };
  const dt = Math.min(deltaMs / 1000, 0.064);
  const force = -stiffness * (state.value - target);
  const dampingForce = -damping * state.velocity;
  const acceleration = (force + dampingForce) / mass;
  const velocity = state.velocity + acceleration * dt;
  const value = state.value + velocity * dt;
  return { value, velocity };
}

/** Returns true when the spring has settled near the target. */
export function isSpringSettled(
  state: SpringState,
  target: number,
  precision = 0.001,
): boolean {
  return Math.abs(state.value - target) < precision && Math.abs(state.velocity) < precision;
}

/**
 * Animate a numeric value with a spring until settled.
 * GPU-safe: apply the returned values to transform or opacity only.
 */
export function animateSpring(
  from: number,
  to: number,
  onUpdate: (value: number) => void,
  options: SpringOptions & { onComplete?: () => void } = {},
): () => void {
  let state: SpringState = { value: from, velocity: 0 };
  let rafId = 0;
  let lastTime = performance.now();
  let cancelled = false;

  const tick = (now: number): void => {
    if (cancelled) return;
    const delta = now - lastTime;
    lastTime = now;
    state = stepSpring(state, to, delta, options);
    onUpdate(state.value);
    if (isSpringSettled(state, to, options.precision)) {
      onUpdate(to);
      options.onComplete?.();
      return;
    }
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}

/**
 * Interpolate between two values with an ease-out curve.
 * Suitable for one-shot transitions when spring is too bouncy.
 */
export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/** Linear interpolation. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

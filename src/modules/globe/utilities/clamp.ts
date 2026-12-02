/**
 * Numeric clamp utility used across the engine.
 *
 * Lives in its own module to avoid re-export cycles between
 * utilities and math.
 */

export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}
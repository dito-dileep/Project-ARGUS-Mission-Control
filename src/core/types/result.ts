/**
 * `Result<T, E>` — typed success/failure envelope.
 *
 * Core subsystems never throw across their public boundaries;
 * they return `Result` so callers must pattern-match the outcome.
 * This keeps the event bus and command registry immune to
 * uncaught exceptions from third-party plugins.
 */

export type Result<T, E = Error> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

/** Build a successful `Result`. */
export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

/** Build a failed `Result`. */
export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

/** Type guard: `true` when the result is a success. */
export function isOk<T, E>(
  result: Result<T, E>,
): result is { ok: true; value: T } {
  return result.ok;
}

/** Type guard: `true` when the result is a failure. */
export function isErr<T, E>(
  result: Result<T, E>,
): result is { ok: false; error: E } {
  return !result.ok;
}

/**
 * Map a success value through `fn`, leaving failures untouched.
 */
export function mapResult<T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => U,
): Result<U, E> {
  return result.ok ? ok(fn(result.value)) : result;
}

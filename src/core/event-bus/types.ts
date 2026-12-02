/**
 * Public types for the event bus subsystem.
 */

import type { EventName } from '../ids';

/**
 * Maps an event name to the tuple of arguments published with it.
 *
 * Subscribers receive the exact tuple shape per event when using
 * a typed `EventBus<EventMap>`. Wildcard subscribers receive a
 * loosely-typed fallback signature.
 */
export type EventMap = Record<string, unknown[]>;

/**
 * Type-safe listener for a specific event `K` of `M`.
 */
export type Listener<M extends EventMap, K extends keyof M & string> = (
  ...args: M[K]
) => void;

/**
 * Loose-typed wildcard listener. Receives the originating event name
 * followed by the published payload.
 */
export type WildcardListener = (eventName: EventName, payload: unknown[]) => void;

/**
 * Opaque subscription handle. Pass to `EventBus.unsubscribe` to
 * remove a listener without retaining the original function.
 */
export interface Subscription {
  readonly id: string;
}

/**
 * Internal storage shape. One slot per event name, holding the
 * subscribers registered against it.
 */
export interface ListenerEntry {
  readonly id: string;
  readonly fn: (eventName: EventName, payload: unknown[]) => void;
  readonly once: boolean;
}

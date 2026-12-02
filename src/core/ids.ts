/**
 * Branded ID types.
 *
 * These prevent accidental cross-pollination of identifiers across
 * subsystems: a `PluginId` cannot be silently used where a `CommandId`
 * is expected, even though both are strings at runtime.
 *
 * Construct branded IDs through the `as*` helpers. They are plain
 * casts — the brand only exists at the type level.
 */

declare const __brand: unique symbol;

type Brand<T, B extends string> = T & { readonly [__brand]: B };

/** Stable identifier for a registered plugin. */
export type PluginId = Brand<string, 'PluginId'>;

/** Stable identifier for a registered command. */
export type CommandId = Brand<string, 'CommandId'>;

/** Name of an event on the bus (e.g. `'plugin:registered'`). */
export type EventName = Brand<string, 'EventName'>;

/** Wildcard event name. Subscribes to every event. */
export const WILDCARD_EVENT: EventName = '*' as EventName;

/** Cast a plain string into a `PluginId`. */
export function asPluginId(value: string): PluginId {
  return value as PluginId;
}

/** Cast a plain string into a `CommandId`. */
export function asCommandId(value: string): CommandId {
  return value as CommandId;
}

/** Cast a plain string into an `EventName`. */
export function asEventName(value: string): EventName {
  return value as EventName;
}

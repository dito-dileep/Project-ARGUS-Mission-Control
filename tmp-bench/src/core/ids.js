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
/** Wildcard event name. Subscribes to every event. */
export const WILDCARD_EVENT = '*';
/** Cast a plain string into a `PluginId`. */
export function asPluginId(value) {
    return value;
}
/** Cast a plain string into a `CommandId`. */
export function asCommandId(value) {
    return value;
}
/** Cast a plain string into an `EventName`. */
export function asEventName(value) {
    return value;
}

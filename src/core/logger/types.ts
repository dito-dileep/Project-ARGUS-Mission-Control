/**
 * Public types for the logging subsystem.
 */

import type { EventBus } from '../event-bus';

/**
 * Severity levels supported by the logger.
 *
 * - `debug`   — verbose diagnostics, disabled in production.
 * - `info`    — normal operational events.
 * - `warning` — recoverable anomaly that may need attention.
 * - `error`   — failure that broke the current operation.
 * - `success` — completion of a significant positive operation.
 */
export type LogLevel = 'debug' | 'info' | 'warning' | 'error' | 'success';

/** Single structured log entry. */
export interface LogEntry {
  readonly id: string;
  readonly timestamp: number;
  readonly level: LogLevel;
  readonly source: string;
  readonly message: string;
  readonly context?: Readonly<Record<string, unknown>>;
}

/**
 * Pluggable sink receives every entry. Sinks are invoked synchronously
 * in registration order. Errors thrown by a sink are caught and
 * forwarded to the next sink; they never propagate to the caller.
 */
export type LoggerSink = (entry: LogEntry) => void;

/**
 * Map of well-known logger events emitted onto the event bus.
 * The logger publishes `logger:entry` for every entry it records.
 */
export interface LoggerEventMap extends Record<string, unknown[]> {
  'logger:entry': [LogEntry];
}

export type LoggerBus = Pick<EventBus<LoggerEventMap>, 'publish'>;

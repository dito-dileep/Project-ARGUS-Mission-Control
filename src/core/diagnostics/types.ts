/**
 * Public types for the diagnostics subsystem.
 */

import type { LogLevel } from '../logger';
import type { HealthStatus } from '../health';
import type { CameraInfo } from '../rendering/RendererInterface';

/**
 * Snapshot of internal counters captured by the diagnostics service.
 *
 * Returned by `snapshot()` and emitted on the bus as
 * `diagnostics:snapshot`.
 */
export interface DiagnosticsSnapshot {
  timestamp: number;
  uptimeMs: number;
  registeredPlugins: number;
  startedPlugins: number;
  failedPlugins: number;
  registeredCommands: number;
  totalLogsByLevel: Readonly<Record<LogLevel, number>>;
  totalEventsPublished: number;
  totalCommandsExecuted: number;
  aggregateHealth: HealthStatus;
  lastFps?: number;
  avgFrameTimeMs?: number;
  rendererName?: string;
  activeObjects?: number;
}

export interface RendererMetricsPayload {
  lastFps?: number;
  avgFrameTimeMs?: number;
  rendererName?: string;
  activeObjects?: number;
  camera?: CameraInfo;
  enabledLayers?: ReadonlyArray<string>;
  simulationTimeMs?: number;
  pluginCount?: number;
  memoryMb?: number;
}

export interface DiagnosticsEventMap extends Record<string, unknown[]> {
  'diagnostics:snapshot': [DiagnosticsSnapshot];
  'diagnostics:renderer-metrics': [RendererMetricsPayload];
  'diagnostics:overlay-toggle': [];
}

export interface RenderingEventMap extends Record<string, unknown[]> {
  'renderer:mounted': [{ name: string; containerId: string }];
  'renderer:unmounted': [{ containerId: string }];
}

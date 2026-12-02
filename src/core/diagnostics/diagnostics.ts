/**
 * @fileoverview DiagnosticsService.ts
 * @description Runtime telemetry about the core itself.
 *
 * The service listens to internal bus events (including rendering metrics)
 * to keep counters current, then exposes a `snapshot()` that captures the current state.
 */

import { asEventName } from '../ids';
import type { EventBus } from '../event-bus';
import type { LogLevel } from '../logger';
import type { PluginManager } from '../plugin';
import type { CommandRegistry } from '../command';
import type { HealthMonitor } from '../health';
import type { HealthStatus } from '../health';
import type { DiagnosticsSnapshot, RendererMetricsPayload } from './types';

export class DiagnosticsService {
  private applicationStart: number;
  private totalEventsPublished = 0;
  private totalCommandsExecuted = 0;
  private totalLogsByLevel: Record<LogLevel, number> = {
    debug: 0,
    info: 0,
    warning: 0,
    error: 0,
    success: 0,
  };
  private readonly bus: EventBus;
  private readonly plugins: PluginManager;
  private readonly commands: CommandRegistry;
  private readonly health: HealthMonitor;

  // New State for Rendering Performance Metrics (Phase 4b)
  private lastRenderMetrics: { fps?: number, frameTimeMs?: number } = {};


  public constructor(
    bus: EventBus,
    plugins: PluginManager,
    commands: CommandRegistry,
    health: HealthMonitor,
  ) {
    this.bus = bus;
    this.plugins = plugins;
    this.commands = commands;
    this.health = health;
    this.applicationStart = Date.now();

    // Self-instrument via bus events. Use a wildcard listener so
    // every event contributes to `totalEventsPublished`.
    bus.subscribeAll((eventName) => {
      if (eventName !== asEventName('diagnostics:snapshot') &&
          !eventName.startsWith('diagnostics:')) { // Exclude internal diagnostic events from the general counter if desired
        this.totalEventsPublished += 1;
      }
    });

    // Logger entries drive the per-level counters.
    bus.subscribe(asEventName('logger:entry'), (entry: unknown) => {
      if (
        entry !== null &&
        typeof entry === 'object' &&
        'level' in entry
      ) {
        const level = (entry as { level: LogLevel }).level;
        this.totalLogsByLevel[level] += 1;
      }
    });

    // Command executions drive the executed counter.
    bus.subscribe(asEventName('command:executed'), () => {
      this.totalCommandsExecuted += 1;
    });

    // *** NEW SUBSCRIPTION: Renderer Performance Metrics (Phase 4b) ***
    bus.subscribe(asEventName('diagnostics:renderer-metrics'), ((payload: RendererMetricsPayload) => {
      this.lastRenderMetrics = {
        fps: payload.lastFps,
        frameTimeMs: payload.avgFrameTimeMs,
      };
    }) as never);
  }

  /** Capture the current snapshot and publish it to the bus. */
  public snapshot(): DiagnosticsSnapshot {
    const pluginStatuses = this.plugins.getAll();
    const registeredPlugins = pluginStatuses.length;
    const startedPlugins = pluginStatuses.filter(
      (s) => s.state === 'started',
    ).length;
    const failedPlugins = pluginStatuses.filter(
      (s) => s.state === 'failed',
    ).length;

    let aggregateHealth: HealthStatus;
    try {
      aggregateHealth = this.health.getAggregate();
    } catch (e) {
      console.warn("Could not determine health status:", e);
      aggregateHealth = 'healthy';
    }

    const snap: DiagnosticsSnapshot = {
      timestamp: Date.now(),
      uptimeMs: Date.now() - this.applicationStart,
      registeredPlugins,
      startedPlugins,
      failedPlugins,
      registeredCommands: this.commands.count(),
      totalLogsByLevel: { ...this.totalLogsByLevel },
      totalEventsPublished: this.totalEventsPublished,
      totalCommandsExecuted: this.totalCommandsExecuted,
      aggregateHealth,
      // Include rendering metrics in the snapshot payload
      lastFps: this.lastRenderMetrics.fps,
      avgFrameTimeMs: this.lastRenderMetrics.frameTimeMs,
    };

    this.bus.publish(
      asEventName('diagnostics:snapshot'),
      snap as DiagnosticsSnapshot,
    );
    return snap;
  }

  /**
   * Periodically publish a snapshot. Returns a handle that stops the interval when invoked. Intended for future diagnostics UI;
   * not wired into the shell in M1.
   */
  public startAutoSnapshot(intervalMs: number): () => void {
    if (intervalMs <= 0) {
      throw new Error('Diagnostics: intervalMs must be positive.');
    }
    const handle = globalThis.setInterval(() => this.snapshot(), intervalMs);
    return () => globalThis.clearInterval(handle);
  }

  /** Reset the application start timestamp; resets uptime to zero. */
  public resetUptime(): void {
    this.applicationStart = Date.now();
  }
}
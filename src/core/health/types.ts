/**
 * Public types for the health subsystem.
 */

/**
 * Coarse health states.
 *
 * - `healthy`  — nominal operation.
 * - `warning`  — degraded but functional.
 * - `critical` — failing; the component should not be relied upon.
 * - `offline`  — unreachable or stopped.
 */
export type HealthStatus = 'healthy' | 'warning' | 'critical' | 'offline';

/** Snapshot of a single component's health. */
export interface HealthReport {
  readonly id: string;
  readonly status: HealthStatus;
  readonly message?: string;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly timestamp: number;
}

/**
 * Provider invoked by the HealthMonitor on demand to obtain the
 * latest report for a registered component.
 */
export type HealthProvider = () => HealthReport;

/**
 * Priority ordering used by `getAggregate`. Higher number = worse.
 */
export const HEALTH_PRIORITY: Readonly<Record<HealthStatus, number>> = {
  healthy: 0,
  warning: 1,
  critical: 2,
  offline: 3,
};

/**
 * HealthMonitor — aggregate + per-component health reporting.
 *
 * Every module (plugin, command, service) can register a provider
 * that returns a `HealthReport` on demand. The monitor caches the
 * latest report per component and exposes an aggregate derived from
 * the worst reported status.
 *
 * Aggregates use the priority `offline > critical > warning > healthy`.
 */

import { HEALTH_PRIORITY } from './types';
import type { HealthProvider, HealthReport, HealthStatus } from './types';

export class HealthMonitor {
  private readonly providers = new Map<string, HealthProvider>();
  private readonly cache = new Map<string, HealthReport>();

  /** Register a health provider. Overwrites any previous provider. */
  public register(id: string, provider: HealthProvider): () => void {
    this.providers.set(id, provider);
    this.cache.delete(id);
    return () => this.unregister(id);
  }

  /** Remove a previously registered provider. */
  public unregister(id: string): void {
    this.providers.delete(id);
    this.cache.delete(id);
  }

  /** Number of registered providers. */
  public size(): number {
    return this.providers.size;
  }

  /** List of registered provider ids. */
  public list(): ReadonlyArray<string> {
    return Array.from(this.providers.keys());
  }

  /**
   * Read the latest report for `id`. If a provider is registered,
   * invokes it (catching provider errors and reporting them as a
   * critical report). Returns `undefined` if no provider exists.
   */
  public getReport(id: string): HealthReport | undefined {
    const provider = this.providers.get(id);
    if (!provider) return undefined;

    try {
      const report = provider();
      this.cache.set(id, report);
      return report;
    } catch (error) {
      const failure: HealthReport = {
        id,
        status: 'critical',
        message: error instanceof Error ? error.message : String(error),
        timestamp: Date.now(),
      };
      this.cache.set(id, failure);
      return failure;
    }
  }

  /**
   * Return every cached report, refreshing any that have not yet
   * been read this turn. New ids may appear; removed ids disappear.
   */
  public getAll(): ReadonlyArray<HealthReport> {
    for (const id of Array.from(this.providers.keys())) {
      this.getReport(id);
    }
    return Array.from(this.cache.values());
  }

  /** Last cached report for `id` without invoking its provider. */
  public getCached(id: string): HealthReport | undefined {
    return this.cache.get(id);
  }

  /**
   * Refresh every provider and return the worst status across them.
   * Returns `healthy` when nothing is registered.
   */
  public getAggregate(): HealthStatus {
    let worst: HealthStatus = 'healthy';
    let worstScore = HEALTH_PRIORITY[worst];

    for (const id of this.providers.keys()) {
      const report = this.getReport(id);
      if (!report) continue;
      const score = HEALTH_PRIORITY[report.status];
      if (score > worstScore) {
        worst = report.status;
        worstScore = score;
      }
    }

    return worst;
  }

  /** Remove every registration. */
  public clear(): void {
    this.providers.clear();
    this.cache.clear();
  }
}

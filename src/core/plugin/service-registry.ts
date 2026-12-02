/**
 * ServiceRegistry — shared service locator for plugins and React.
 *
 * Plugins register their services by string id; the React tree and
 * other plugins fetch them by the same id. This is the only sanctioned
 * way to share a service instance across the plugin boundary.
 *
 * The registry is held by the `CoreEngine` and survives plugin
 * lifecycles; unregistering happens on plugin dispose.
 */

import type { ServiceRegistry } from './types';

export class ServiceRegistryImpl implements ServiceRegistry {
  private readonly services = new Map<string, unknown>();

  public register<T>(id: string, service: T): () => void {
    this.services.set(id, service);
    return () => {
      this.services.delete(id);
    };
  }

  public get<T>(id: string): T | undefined {
    return this.services.get(id) as T | undefined;
  }

  public has(id: string): boolean {
    return this.services.has(id);
  }

  public ids(): ReadonlyArray<string> {
    return Array.from(this.services.keys());
  }
}
/**
 * Globe status — publishes consolidated globe state to the status bar.
 * Boot-phase channels are transient; only essential channels persist.
 */

import { asEventName } from '../../core/ids';
import type { EventBus } from '../../core/event-bus';
import type { StatusService } from '../../status/types';
import { asStatusChannelId } from '../../status/types';

export type GlobeStatusPhase =
  | 'initializing'
  | 'boot'
  | 'renderer-ready'
  | 'earth-ready'
  | 'layers-loaded'
  | 'systems-online'
  | 'simulation-connected'
  | 'diagnostics-active'
  | 'ready';

export interface GlobeStatusSnapshot {
  readonly phase: GlobeStatusPhase;
  readonly rendererReady: boolean;
  readonly earthReady: boolean;
  readonly layersLoaded: boolean;
  readonly simulationConnected: boolean;
  readonly diagnosticsActive: boolean;
  readonly message: string;
}

const STATUS_CHANNELS = {
  globe: asStatusChannelId('status:globe.state'),
  simulation: asStatusChannelId('status:globe.simulation'),
} as const;

export class GlobeStatusPublisher {
  private readonly bus: EventBus;
  private readonly status: StatusService | undefined;
  private snapshot: GlobeStatusSnapshot = {
    phase: 'boot',
    rendererReady: false,
    earthReady: false,
    layersLoaded: false,
    simulationConnected: false,
    diagnosticsActive: false,
    message: 'Boot sequence…',
  };

  public constructor(bus: EventBus, status?: StatusService) {
    this.bus = bus;
    this.status = status;
  }

  public getSnapshot(): GlobeStatusSnapshot {
    return this.snapshot;
  }

  public setRendererReady(): void {
    this.update({ rendererReady: true, phase: 'renderer-ready', message: 'Renderer ready' });
  }

  public setEarthReady(): void {
    this.update({ earthReady: true, phase: 'earth-ready', message: 'Earth ready' });
    this.publishGlobe('Earth', 'Online', 'ok');
  }

  public setLayersLoaded(count: number): void {
    this.update({ layersLoaded: true, phase: 'layers-loaded', message: `${count} layers loaded` });
  }

  public setSystemsOnline(): void {
    this.update({ phase: 'systems-online', message: 'Systems online' });
  }

  public setSimulationConnected(active: boolean): void {
    this.update({
      simulationConnected: active,
      phase: active ? 'simulation-connected' : this.snapshot.phase,
      message: active ? 'Simulation connected' : this.snapshot.message,
    });
    this.status?.publish({
      id: STATUS_CHANNELS.simulation,
      owner: 'argus.globe' as never,
      label: 'Simulation',
      value: active ? 'Active' : 'Idle',
      level: active ? 'info' : 'idle',
      slot: 'right',
      visibility: active ? 'permanent' : 'transient',
      order: 110,
    });
  }

  public setDiagnosticsActive(): void {
    this.update({ diagnosticsActive: true, phase: 'diagnostics-active', message: 'Diagnostics active' });
  }

  public setReady(): void {
    this.update({ phase: 'ready', message: 'Mission ready' });
    this.publishGlobe('Globe', 'Ready', 'ok');
    this.bus.publish(asEventName('globe:ready'), this.snapshot);
  }

  private update(partial: Partial<GlobeStatusSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...partial };
    this.bus.publish(asEventName('globe:status-changed'), this.snapshot);
  }

  private publishGlobe(
    label: string,
    value: string,
    level: 'ok' | 'info' | 'idle',
  ): void {
    this.status?.publish({
      id: STATUS_CHANNELS.globe,
      owner: 'argus.globe' as never,
      label,
      value,
      level,
      slot: 'right',
      visibility: 'permanent',
      order: 100,
    });
  }
}

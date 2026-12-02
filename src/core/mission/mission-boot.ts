/**
 * Mission Boot Sequence — orchestrates the premium startup experience.
 *
 * Sequence:
 *   Application launches → Mission Control initializes → Renderer initializes
 *   → Earth fades in → Camera eases into position → Status indicators activate
 *   → Diagnostics available → Mission ready
 */

import { asEventName } from '../ids';
import type { EventBus } from '../event-bus';
import type { Logger } from '../logger';
import type { StatusService } from '../../status/types';
import { asStatusChannelId } from '../../status/types';

export type MissionBootPhase =
  | 'boot'
  | 'mission-control'
  | 'renderer'
  | 'earth'
  | 'camera'
  | 'systems'
  | 'diagnostics'
  | 'ready';

export interface MissionBootSnapshot {
  readonly phase: MissionBootPhase;
  readonly label: string;
  readonly progress: number;
  readonly ready: boolean;
}

const PHASE_ORDER: ReadonlyArray<{ phase: MissionBootPhase; label: string }> = [
  { phase: 'boot', label: 'Boot sequence' },
  { phase: 'mission-control', label: 'Mission Control' },
  { phase: 'renderer', label: 'Renderer' },
  { phase: 'earth', label: 'Earth' },
  { phase: 'camera', label: 'Camera' },
  { phase: 'systems', label: 'Systems online' },
  { phase: 'diagnostics', label: 'Diagnostics' },
  { phase: 'ready', label: 'Mission ready' },
];

const MISSION_STATUS_CHANNEL = asStatusChannelId('status:mission.boot');

export class MissionBootService {
  private readonly bus: EventBus;
  private readonly logger: Logger;
  private readonly status?: StatusService;
  private snapshot: MissionBootSnapshot = {
    phase: 'boot',
    label: 'Boot sequence',
    progress: 0,
    ready: false,
  };
  private readonly listeners = new Set<(snap: MissionBootSnapshot) => void>();

  public constructor(bus: EventBus, logger: Logger, status?: StatusService) {
    this.bus = bus;
    this.logger = logger;
    this.status = status;
  }

  public getSnapshot(): MissionBootSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: (snap: MissionBootSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** Called when React shell mounts. */
  public onMissionControlReady(): void {
    this.advance('mission-control');
  }

  /** Called when renderer service is ready. */
  public onRendererReady(): void {
    this.advance('renderer');
  }

  /** Called when Earth imagery/layers are loaded. */
  public onEarthReady(): void {
    this.advance('earth');
  }

  /** Called after camera fly-to completes. */
  public onCameraReady(): void {
    this.advance('camera');
  }

  /** Called when subsystems report online. */
  public onSystemsOnline(): void {
    this.advance('systems');
  }

  /** Called when diagnostics overlay becomes available. */
  public onDiagnosticsReady(): void {
    this.advance('diagnostics');
  }

  /** Final phase — mission control is fully operational. */
  public onMissionReady(): void {
    this.advance('ready');
    this.snapshot = { ...this.snapshot, ready: true, progress: 1 };
    this.publish();
    this.bus.publish(asEventName('mission:ready'), this.snapshot);
    this.logger.info('Mission Control ready.');
  }

  private advance(phase: MissionBootPhase): void {
    const index = PHASE_ORDER.findIndex((p) => p.phase === phase);
    const entry = PHASE_ORDER[index];
    if (!entry) return;

    const progress = (index + 1) / PHASE_ORDER.length;
    this.snapshot = {
      phase,
      label: entry.label,
      progress,
      ready: phase === 'ready',
    };
    this.publish();
    this.bus.publish(asEventName('mission:boot-phase'), this.snapshot);
    this.logger.debug(`Mission boot: ${entry.label}`);
  }

  private publish(): void {
    for (const listener of Array.from(this.listeners)) {
      try { listener(this.snapshot); } catch { /* swallow */ }
    }

    this.status?.publish({
      id: MISSION_STATUS_CHANNEL,
      owner: 'argus.shell',
      label: 'Mission',
      value: this.snapshot.ready ? 'Ready' : this.snapshot.label,
      level: this.snapshot.ready ? 'ok' : 'info',
      slot: 'center',
      visibility: 'permanent',
      order: 10,
    });
  }
}

export const MISSION_BOOT_SERVICE_ID = 'argus.mission.boot' as const;

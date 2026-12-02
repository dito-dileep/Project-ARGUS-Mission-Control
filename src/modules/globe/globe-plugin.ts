/**
 * GlobePlugin — installs the bridged Earth engine into the core.
 *
 * The engine delegates all rendering to GlobeRendererService →
 * CesiumAdapter. It is bound when RenderHost attaches the renderer.
 */

import { asPluginId } from '../../core/ids';
import type { Plugin } from '../../core/plugin';
import type { BridgedEarthEngine } from './bridged-earth-engine';
import { createBridgedEarthEngine } from './bridged-earth-engine';
import { registerGlobeCommands } from './commands/globe-commands';
import { DEFAULT_CONFIGURATION } from './configuration/defaults';
import type { EarthEventMap } from './types/events';
import {
  RENDERER_SERVICE_ID,
  type RendererService,
} from '../../core/rendering/rendering-plugin';
import { STATUS_SERVICE_ID } from '../../status/status-plugin';
import type { StatusService } from '../../status/types';

export const GLOBE_PLUGIN_ID = asPluginId('argus.globe');
export const GLOBE_SERVICE_ID = 'argus.globe.service';
export const GLOBE_DOCK_PANEL_ID = 'argus.globe.view' as never;

/** Public service surface other plugins see. */
export interface GlobeService {
  /** Resolve the live engine. `undefined` if renderer not bound yet. */
  getEngine(): BridgedEarthEngine | undefined;
  /** Bind the engine to an active GlobeRendererService instance. */
  bindRenderer(containerId: string): BridgedEarthEngine | undefined;
  /** Release the engine (used on unmount). */
  release(): void;
}

class GlobeServiceImpl implements GlobeService {
  private engine: BridgedEarthEngine | undefined;
  private cleanupCommands: (() => void) | undefined;
  private readonly ctx: {
    bus: import('../../core/event-bus').EventBus;
    logger: import('../../core/logger').Logger;
    getRendererService: () => RendererService | undefined;
    getStatusService: () => StatusService | undefined;
    registerCommands: (registrar: {
      commands: import('../../core/command').CommandRegistry;
      services: import('../../core/plugin').ServiceRegistry;
    }) => () => void;
  };

  public constructor(ctx: GlobeServiceImpl['ctx']) {
    this.ctx = ctx;
  }

  public getEngine(): BridgedEarthEngine | undefined {
    return this.engine;
  }

  public bindRenderer(_containerId: string): BridgedEarthEngine | undefined {
    if (this.engine) return this.engine;

    const rendererService = this.ctx.getRendererService();
    const globeService = rendererService?.getService();
    if (!globeService?.isReady()) return undefined;

    this.engine = createBridgedEarthEngine({
      bus: this.ctx.bus,
      logger: this.ctx.logger,
      renderer: globeService,
      configuration: DEFAULT_CONFIGURATION,
      status: this.ctx.getStatusService(),
    });

    this.engine.start();
    return this.engine;
  }

  public release(): void {
    if (!this.engine) return;
    this.engine.stop();
    this.engine.dispose();
    this.cleanupCommands?.();
    this.cleanupCommands = undefined;
    this.engine = undefined;
  }

  public registerCommands(registrar: {
    commands: import('../../core/command').CommandRegistry;
    services: import('../../core/plugin').ServiceRegistry;
  }): void {
    this.cleanupCommands = this.ctx.registerCommands(registrar);
  }
}

let activeService: GlobeServiceImpl | undefined;

export const globePlugin: Plugin = {
  id: GLOBE_PLUGIN_ID,
  name: 'Earth Rendering Engine',
  version: '0.2.0',
  dependencies: [asPluginId('argus.rendering')],

  initialize(ctx): void {
    ctx.logger.info('Earth engine initialising.', { version: '0.2.0' });
  },

  start(ctx): void {
    const service = new GlobeServiceImpl({
      bus: ctx.bus,
      logger: ctx.logger,
      getRendererService: () =>
        ctx.services.get<RendererService>(RENDERER_SERVICE_ID),
      getStatusService: () =>
        ctx.services.get<StatusService>(STATUS_SERVICE_ID),
      registerCommands: (registrar) => registerGlobeCommands(registrar),
    });

    activeService = service;
    ctx.services.register<GlobeService>(GLOBE_SERVICE_ID, service);

    service.registerCommands({
      commands: ctx.commands,
      services: ctx.services,
    });

    (globalThis as { __argusGlobeService?: GlobeService }).__argusGlobeService = service;
    ctx.logger.info('Earth engine installed (bridged to renderer).');
  },

  stop(ctx): void {
    activeService?.release();
    activeService = undefined;
    ctx.logger.info('Earth engine stopped.');
  },

  health(): import('../../core/health').HealthReport {
    const engine = activeService?.getEngine();
    return {
      id: GLOBE_PLUGIN_ID as unknown as string,
      status: engine?.isReady() ? 'healthy' : 'warning',
      message: engine?.isReady()
        ? 'Earth engine running (bridged).'
        : 'Earth engine awaiting renderer bind.',
      timestamp: Date.now(),
    };
  },
};

export type { EarthEventMap };

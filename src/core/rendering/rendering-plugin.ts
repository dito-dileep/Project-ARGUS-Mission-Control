/**
 * Rendering plugin — registers the globe renderer service and commands.
 */

import { asEventName, asPluginId } from '../ids';
import type { EventBus } from '../event-bus';
import type { Command } from '../command';
import type { Plugin } from '../plugin';
import { GlobeRendererService } from './GlobeRendererService';
import { CesiumAdapter } from './CesiumAdapter';
import { buildRenderingCommands } from './rendering-commands';
import type { ViewState } from './RendererInterface';

export const RENDERING_PLUGIN_ID = asPluginId('argus.rendering');
export const RENDERER_SERVICE_ID = 'argus.renderer.service';

export interface RendererService {
  readonly rendererName: string;
  attach(containerId: string): GlobeRendererService;
  detach(): void;
  getService(): GlobeRendererService | undefined;
  getDefaultView(): ViewState;
}

class RendererServiceImpl implements RendererService {
  public readonly rendererName = 'Cesium';
  private service: GlobeRendererService | null = null;
  private readonly bus: EventBus;
  private readonly registerCommand: (command: Command<unknown[], unknown>) => () => void;
  private readonly toggleDiagnostics: () => void;

  public constructor(
    bus: EventBus,
    registerCommand: (command: Command<unknown[], unknown>) => () => void,
    toggleDiagnostics: () => void,
  ) {
    this.bus = bus;
    this.registerCommand = registerCommand;
    this.toggleDiagnostics = toggleDiagnostics;
  }

  public attach(containerId: string): GlobeRendererService {
    if (this.service) return this.service;

    this.service = new GlobeRendererService(
      containerId,
      () => new CesiumAdapter(),
      this.bus,
    );

    return this.service;
  }

  public detach(): void {
    this.service?.cleanupView();
    this.service = null;
  }

  public getService(): GlobeRendererService | undefined {
    return this.service ?? undefined;
  }

  public getDefaultView(): ViewState {
    return {
      currentTime: Date.now(),
      cameraPosition: [0, 20, 15_000_000],
      fieldOfView: 60,
    };
  }

  public registerCommands(): () => void {
    const cleanups: Array<() => void> = [];
    for (const command of buildRenderingCommands({
      getService: () => this.service,
      getDefaultView: () => this.getDefaultView(),
      toggleDiagnostics: this.toggleDiagnostics,
    })) {
      cleanups.push(this.registerCommand(command));
    }
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }
}

let activeService: RendererServiceImpl | undefined;
let cleanupCommands: (() => void) | undefined;

export const renderingPlugin: Plugin = {
  id: RENDERING_PLUGIN_ID,
  name: 'Globe Rendering',
  version: '0.1.0',
  dependencies: [],

  initialize(ctx): void {
    ctx.logger.info('Rendering abstraction layer initialising.');
  },

  start(ctx): void {
    const service = new RendererServiceImpl(
      ctx.bus,
      (command) => ctx.commands.register(command),
      () => ctx.bus.publish(asEventName('diagnostics:overlay-toggle'), undefined),
    );
    activeService = service;
    ctx.services.register<RendererService>(RENDERER_SERVICE_ID, service);
    cleanupCommands = service.registerCommands();
    ctx.logger.info('Rendering service installed.', { backend: service.rendererName });
  },

  stop(ctx): void {
    cleanupCommands?.();
    cleanupCommands = undefined;
    activeService?.detach();
    activeService = undefined;
    ctx.logger.info('Rendering service stopped.');
  },

  health(): import('../health').HealthReport {
    const ready = activeService?.getService()?.isReady() ?? false;
    return {
      id: RENDERING_PLUGIN_ID as unknown as string,
      status: ready ? 'healthy' : 'warning',
      message: ready ? 'Renderer active.' : 'Renderer not mounted.',
      timestamp: Date.now(),
    };
  },
};

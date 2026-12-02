/**
 * @fileoverview RenderHost.tsx
 * @description React host for the globe renderer with premium boot sequence.
 *
 * The Cesium viewer initializes exactly once per mount. Boot phase state
 * must never appear in the effect dependency array — doing so destroys
 * and recreates the renderer on every phase transition.
 */

import { useEffect, useRef, useState } from 'react';
import { useCore } from '@core/state/hooks';
import { asEventName } from '@core/ids';
import {
  RENDERER_SERVICE_ID,
  type RendererService,
} from '@core/rendering';
import { GLOBE_SERVICE_ID, type GlobeService } from '@modules/globe/globe-plugin';
import {
  MISSION_BOOT_SERVICE_ID,
  type MissionBootService,
} from '@core/mission/mission-plugin';
import { FEATURE_FLAGS } from '@config/features';
import styles from './RenderHost.module.css';

export interface RenderHostProps {
  readonly containerId?: string;
}

const DEFAULT_CONTAINER_ID = 'argus-render-host';
const FADE_MS = 1200;
const CAMERA_MS = 1400;

type BootPhase = 'loading' | 'fading' | 'camera' | 'ready';

export function RenderHost({
  containerId = DEFAULT_CONTAINER_ID,
}: RenderHostProps): React.JSX.Element {
  const core = useCore();
  const mountRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<BootPhase>('loading');
  const [phase, setPhase] = useState<BootPhase>('loading');
  const [loadingLabel, setLoadingLabel] = useState('Initializing renderer…');

  const setBootPhase = (next: BootPhase): void => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    const element = mountRef.current;
    if (!element) return;

    element.id = containerId;

    const missionBoot = core.getServices().get<MissionBootService>(MISSION_BOOT_SERVICE_ID);
    const rendererService = core.getServices().get<RendererService>(RENDERER_SERVICE_ID);
    if (!rendererService) {
      core.getLogger().error('RenderHost: renderer service is not registered.');
      return;
    }

    let disposed = false;

    const runBootSequence = async (): Promise<void> => {
      try {
        const globeService =
          rendererService.getService() ?? rendererService.attach(containerId);

        if (!globeService.isReady()) {
          setLoadingLabel('Initializing renderer…');
          await globeService.initializeView({ worldTime: Date.now() });
        }
        if (disposed) return;

        missionBoot?.onRendererReady();
        setLoadingLabel('Binding Earth engine…');

        const globePlugin = core.getServices().get<GlobeService>(GLOBE_SERVICE_ID);
        let engine = globePlugin?.getEngine();
        if (!engine) {
          engine = globePlugin?.bindRenderer(containerId);
        }
        if (!engine || disposed) return;

        const rect = element.getBoundingClientRect();
        engine.resize(rect.width, rect.height);

        missionBoot?.onEarthReady();
        setLoadingLabel('Earth online…');
        setBootPhase('fading');

        await delay(FADE_MS);
        if (disposed) return;

        setBootPhase('camera');
        setLoadingLabel('Camera positioning…');
        missionBoot?.onSystemsOnline();

        await engine.flyHome(CAMERA_MS);
        if (disposed) return;

        missionBoot?.onCameraReady();
        setBootPhase('ready');
        missionBoot?.onDiagnosticsReady();
        missionBoot?.onMissionReady();

      } catch (error: unknown) {
        if (disposed) return;
        core.getLogger().error('RenderHost: boot sequence failed.', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    };

    void runBootSequence();

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const service = rendererService.getService();
      service?.handleResize(entry.contentRect.width, entry.contentRect.height);
      core.getServices().get<GlobeService>(GLOBE_SERVICE_ID)
        ?.getEngine()
        ?.resize(entry.contentRect.width, entry.contentRect.height);
    });
    resizeObserver.observe(element);

    const metricsTimer = (import.meta.env.DEV || FEATURE_FLAGS.diagnostics)
      ? globalThis.setInterval(() => {
          void rendererService.getService()?.reportPerformanceMetrics();
        }, 1000)
      : undefined;

    const statusUnsub = core.getEventBus().subscribe(
      asEventName('globe:status-changed'),
      ((snap: { message: string }) => {
        if (phaseRef.current !== 'ready') setLoadingLabel(snap.message);
      }) as never,
    );

    return () => {
      disposed = true;
      core.getEventBus().unsubscribe(statusUnsub);
      if (metricsTimer !== undefined) globalThis.clearInterval(metricsTimer);
      resizeObserver.disconnect();
      core.getServices().get<GlobeService>(GLOBE_SERVICE_ID)?.release();
      rendererService.detach();
    };
  }, [containerId, core]);

  const showLoading = phase === 'loading' || phase === 'fading' || phase === 'camera';
  const hostVisible = phase === 'fading' || phase === 'camera' || phase === 'ready';

  return (
    <div className={styles.wrapper} data-testid="argus-render-host-wrapper" data-phase={phase}>
      {showLoading && (
        <div
          className={`${styles.loading} ${phase !== 'loading' ? styles.loadingExit : ''}`}
          aria-live="polite"
        >
          <div className={styles.loadingRing} aria-hidden="true">
            <div className={styles.loadingSpinner} />
          </div>
          <span className={styles.loadingText}>{loadingLabel}</span>
          <div className={styles.loadingProgress} aria-hidden="true">
            <div className={styles.loadingProgressBar} data-phase={phase} />
          </div>
        </div>
      )}
      <div
        ref={mountRef}
        className={`${styles.host} ${hostVisible ? styles.hostVisible : ''} ${phase === 'ready' ? styles.hostReady : ''}`}
        data-testid="argus-render-host"
        role="img"
        aria-label="3D globe viewport"
      />
    </div>
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

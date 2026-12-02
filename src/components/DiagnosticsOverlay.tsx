/**
 * Diagnostics — floating glass inspector with collapse and resize.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useCore } from '@core/state/hooks';
import type { DiagnosticsSnapshot, RendererMetricsPayload } from '@core/diagnostics/types';
import { FEATURE_FLAGS } from '@config/features';
import { GLOBE_SERVICE_ID, type GlobeService } from '@modules/globe/globe-plugin';
import styles from './DiagnosticsOverlay.module.css';

function isDevOverlayEnabled(): boolean {
  return import.meta.env.DEV || FEATURE_FLAGS.diagnostics;
}

export function DiagnosticsOverlay(): React.JSX.Element | null {
  const core = useCore();
  const panelRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(isDevOverlayEnabled());
  const [collapsed, setCollapsed] = useState(false);
  const [rendererMetrics, setRendererMetrics] = useState<RendererMetricsPayload>({});
  const [snapshot, setSnapshot] = useState<DiagnosticsSnapshot | null>(null);
  const [globeReady, setGlobeReady] = useState(false);
  const [simulationActive, setSimulationActive] = useState(false);

  const refreshGlobe = useCallback(() => {
    const engine = core.getServices().get<GlobeService>(GLOBE_SERVICE_ID)?.getEngine();
    if (!engine) return;
    setGlobeReady(engine.isReady());
  }, [core]);

  useEffect(() => {
    if (!isDevOverlayEnabled()) return;

    const bus = core.getEventBus();
    const stopAuto = core.getDiagnostics().startAutoSnapshot(1000);

    const unsubMetrics = bus.subscribe(
      'diagnostics:renderer-metrics' as never,
      ((payload: RendererMetricsPayload) => setRendererMetrics(payload)) as never,
    );
    const unsubSnapshot = bus.subscribe(
      'diagnostics:snapshot' as never,
      ((snap: DiagnosticsSnapshot) => setSnapshot(snap)) as never,
    );
    const unsubToggle = bus.subscribe(
      'diagnostics:overlay-toggle' as never,
      (() => setVisible((v) => !v)) as never,
    );
    const unsubGlobe = bus.subscribe(
      'globe:ready' as never,
      (() => { setGlobeReady(true); refreshGlobe(); }) as never,
    );
    const unsubSim = bus.subscribe(
      'orbit:simulation:time-changed' as never,
      (() => setSimulationActive(true)) as never,
    );

    core.getDiagnostics().snapshot();
    refreshGlobe();

    return () => {
      stopAuto();
      bus.unsubscribe(unsubMetrics);
      bus.unsubscribe(unsubSnapshot);
      bus.unsubscribe(unsubToggle);
      bus.unsubscribe(unsubGlobe);
      bus.unsubscribe(unsubSim);
    };
  }, [core, refreshGlobe]);

  if (!isDevOverlayEnabled() || !visible) return null;

  const fps = rendererMetrics.lastFps ?? snapshot?.lastFps ?? 0;
  const frameTime = rendererMetrics.avgFrameTimeMs ?? snapshot?.avgFrameTimeMs ?? 0;
  const fpsNorm = Math.min(100, Math.max(0, fps)) / 100;

  return (
    <aside
      ref={panelRef}
      className={`${styles.inspector} argus-glass`}
      data-collapsed={collapsed}
      aria-label="System inspector"
      data-testid="diagnostics-overlay"
    >
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.headerTitle}>Inspector</span>
          <span className={styles.headerBadge} data-ready={globeReady}>
            {globeReady ? 'Live' : 'Init'}
          </span>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.headerBtn}
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand inspector' : 'Collapse inspector'}
            aria-expanded={!collapsed}
          >
            {collapsed ? '▾' : '▴'}
          </button>
          <button
            type="button"
            className={styles.headerBtn}
            onClick={() => setVisible(false)}
            aria-label="Close inspector"
          >
            ×
          </button>
        </div>
      </header>

      {!collapsed && (
        <div className={styles.body}>
          <section className={styles.metricRow}>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Frame rate</span>
              <span className={styles.metricValue}>{Math.round(fps)}</span>
              <span className={styles.metricUnit}>fps</span>
              <div className={styles.sparkline} aria-hidden="true">
                <div className={styles.sparkFill} style={{ transform: `scaleX(${fpsNorm})` }} />
              </div>
            </div>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Frame</span>
              <span className={styles.metricValue}>{frameTime.toFixed(1)}</span>
              <span className={styles.metricUnit}>ms</span>
            </div>
          </section>

          <dl className={styles.grid}>
            <div><dt>Renderer</dt><dd>{rendererMetrics.rendererName ?? '—'}</dd></div>
            <div><dt>Globe</dt><dd>{globeReady ? 'Ready' : 'Init'}</dd></div>
            <div><dt>Simulation</dt><dd>{simulationActive ? 'Active' : 'Idle'}</dd></div>
            <div><dt>Plugins</dt><dd>{snapshot ? `${snapshot.startedPlugins}/${snapshot.registeredPlugins}` : '—'}</dd></div>
          </dl>

          {rendererMetrics.camera && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Camera</h3>
              <p className={styles.mono}>
                {rendererMetrics.camera.latitude.toFixed(2)}°, {rendererMetrics.camera.longitude.toFixed(2)}°
              </p>
            </section>
          )}
        </div>
      )}
    </aside>
  );
}

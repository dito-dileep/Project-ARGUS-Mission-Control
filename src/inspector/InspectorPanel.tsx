/**
 * Inspector — displays selected object details.
 * Generic fields only; no satellite-specific logic.
 */

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useCore } from '@core/state/hooks';
import {
  OBJECT_SERVICE_ID,
  OBJECT_SELECTION_SERVICE_ID,
} from '@core/objects/types';
import type { ObjectRegistry } from '@core/objects/object-registry';
import type { ObjectSelectionService } from '@core/objects/object-selection';
import type { ArgusObject } from '@core/objects/types';
import styles from './InspectorPanel.module.css';

function formatCoord(value: number, positive: string, negative: string): string {
  const abs = Math.abs(value);
  const dir = value >= 0 ? positive : negative;
  return `${abs.toFixed(4)}° ${dir}`;
}

function EmptyInspector(): React.JSX.Element {
  return (
    <div className={styles.empty}>
      <div className={styles.emptyIcon} aria-hidden="true">◎</div>
      <p className={styles.emptyTitle}>No object selected</p>
      <p className={styles.emptyHint}>
        Select a trackable object on the globe or create a demo object via the command palette.
      </p>
    </div>
  );
}

function InspectorContent({ object }: { readonly object: ArgusObject }): React.JSX.Element {
  const metaEntries = Object.entries(object.metadata);

  return (
    <div className={styles.content}>
      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Identity</h3>
        <dl className={styles.grid}>
          <div><dt>Name</dt><dd>{object.name}</dd></div>
          <div><dt>Type</dt><dd className={styles.mono}>{object.type}</dd></div>
          <div><dt>ID</dt><dd className={styles.mono}>{object.id}</dd></div>
          <div>
            <dt>Status</dt>
            <dd><span className={styles.statusBadge} data-status={object.status}>{object.status}</span></dd>
          </div>
          <div><dt>Lifecycle</dt><dd className={styles.mono}>{object.lifecycle}</dd></div>
        </dl>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Position</h3>
        <dl className={styles.grid}>
          <div><dt>Latitude</dt><dd className={styles.mono}>{formatCoord(object.position.latitude, 'N', 'S')}</dd></div>
          <div><dt>Longitude</dt><dd className={styles.mono}>{formatCoord(object.position.longitude, 'E', 'W')}</dd></div>
          <div><dt>Altitude</dt><dd className={styles.mono}>{object.position.altitudeMeters.toLocaleString()} m</dd></div>
        </dl>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Coordinates</h3>
        <dl className={styles.grid}>
          <div><dt>Velocity</dt><dd className={styles.mono}>{object.velocity.x.toFixed(1)}, {object.velocity.y.toFixed(1)}, {object.velocity.z.toFixed(1)} m/s</dd></div>
          <div><dt>Orientation</dt><dd className={styles.mono}>[{object.orientation.map((v) => v.toFixed(3)).join(', ')}]</dd></div>
          <div><dt>Visible</dt><dd>{object.visible ? 'Yes' : 'No'}</dd></div>
        </dl>
      </section>

      {metaEntries.length > 0 && (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Metadata</h3>
          <dl className={styles.grid}>
            {metaEntries.map(([key, value]) => (
              <div key={key}><dt>{key}</dt><dd className={styles.mono}>{String(value)}</dd></div>
            ))}
          </dl>
        </section>
      )}

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Properties</h3>
        <dl className={styles.grid}>
          <div><dt>Commands</dt><dd>{object.commands.length}</dd></div>
          <div><dt>Events</dt><dd>{object.events.length}</dd></div>
          <div><dt>Created</dt><dd className={styles.mono}>{new Date(object.createdAt).toISOString().slice(0, 19)}</dd></div>
          <div><dt>Updated</dt><dd className={styles.mono}>{new Date(object.updatedAt).toISOString().slice(0, 19)}</dd></div>
        </dl>
      </section>

      <section className={styles.sectionPlaceholder}>
        <h3 className={styles.sectionTitle}>Timeline</h3>
        <p className={styles.placeholder}>Event timeline will appear here when telemetry is connected.</p>
      </section>

      <section className={styles.sectionPlaceholder}>
        <h3 className={styles.sectionTitle}>Telemetry</h3>
        <p className={styles.placeholder}>Live telemetry streams will appear here in a future phase.</p>
      </section>
    </div>
  );
}

export function InspectorPanel(): React.JSX.Element {
  const core = useCore();
  const registry = core.getServices().get<ObjectRegistry>(OBJECT_SERVICE_ID);
  const selection = core.getServices().get<ObjectSelectionService>(OBJECT_SELECTION_SERVICE_ID);

  const selectedId = useSyncExternalStore(
    (onStoreChange) => {
      if (!selection) return () => {};
      return selection.subscribe(onStoreChange);
    },
    () => selection?.getSelected() ?? null,
    () => null,
  );

  const [object, setObject] = useState<ArgusObject | undefined>();

  useEffect(() => {
    if (!registry) return undefined;
    const refresh = (): void => {
      const id = selection?.getSelected() ?? null;
      setObject(id ? registry.get(id) : undefined);
    };
    refresh();
    const unsubObj = core.getEventBus().subscribe(
      'object:updated' as never,
      refresh as never,
    );
    const unsubSel = selection?.subscribe(refresh) ?? (() => {});
    return () => {
      core.getEventBus().unsubscribe(unsubObj);
      unsubSel();
    };
  }, [core, registry, selection, selectedId]);

  if (!object) return <EmptyInspector />;
  return <InspectorContent object={object} />;
}

export const INSPECTOR_PANEL_ID = 'argus.inspector' as const;

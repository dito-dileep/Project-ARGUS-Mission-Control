/**
 * StatusBar — grouped mission-control status pills.
 * Aggregates EventBus channels into readable system groups.
 */

import { useEffect, useMemo, useState } from 'react';
import type { StatusChannel, StatusLevel, StatusService, StatusSnapshot } from './types';
import { STATUS_SERVICE_ID } from './status-plugin';
import { useCore } from '../core/state/hooks';
import styles from './StatusBar.module.css';

const EMPTY_SNAPSHOT: StatusSnapshot = {
  channels: [],
  updatedAt: 0,
  aggregateLevel: 'ok',
};

interface StatusGroup {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly level: StatusLevel;
  readonly pulse: boolean;
}

export function StatusBar(): React.JSX.Element {
  const core = useCore();
  const service = core.getServices().get<StatusService>(STATUS_SERVICE_ID);
  const [snapshot, setSnapshot] = useState<StatusSnapshot>(() =>
    service ? service.snapshot() : EMPTY_SNAPSHOT,
  );
  const [clock, setClock] = useState(() => formatClock(new Date()));

  useEffect(() => {
    if (!service) return undefined;
    setSnapshot(service.snapshot());
    return service.subscribe(setSnapshot);
  }, [service]);

  useEffect(() => {
    const timer = globalThis.setInterval(() => {
      setClock(formatClock(new Date()));
    }, 1000);
    return () => globalThis.clearInterval(timer);
  }, []);

  const groups = useMemo(() => buildGroups(snapshot.channels), [snapshot.channels]);

  return (
    <footer className={`${styles.bar} argus-glass-subtle`} role="contentinfo">
      <div className={styles.pills}>
        {groups.map((group) => (
          <span
            key={group.id}
            className={styles.pill}
            data-level={group.level}
            data-pulse={group.pulse}
            role="status"
            aria-label={`${group.label}: ${group.value}`}
          >
            <span className={styles.pillDot} aria-hidden="true" />
            <span className={styles.pillLabel}>{group.label}</span>
            <span className={styles.pillValue}>{group.value}</span>
          </span>
        ))}
      </div>
      <time className={styles.clock} dateTime={clock}>{clock}</time>
    </footer>
  );
}

function buildGroups(channels: ReadonlyArray<StatusChannel>): StatusGroup[] {
  const visible = channels.filter(
    (c) => c.visibility === 'permanent' || (c.visibility === 'transient' && c.value.length > 0),
  );

  const find = (...labels: string[]): StatusChannel | undefined =>
    visible.find((c) => labels.some((l) => c.label.toLowerCase().includes(l.toLowerCase())));

  const mission = find('mission');
  const globe = find('globe', 'earth');
  const simulation = find('simulation');
  const core = visible.find((c) => c.id.includes('core') || c.label === 'Core');

  const groups: StatusGroup[] = [
    {
      id: 'system',
      label: 'System',
      value: core?.value ?? 'Nominal',
      level: core?.level ?? 'ok',
      pulse: false,
    },
    {
      id: 'renderer',
      label: 'Renderer',
      value: globe?.value ?? 'Ready',
      level: globe?.level ?? 'ok',
      pulse: false,
    },
    {
      id: 'mission',
      label: 'Mission',
      value: mission?.value ?? 'Standby',
      level: mission?.level ?? 'info',
      pulse: mission?.level !== 'ok',
    },
    {
      id: 'simulation',
      label: 'Simulation',
      value: simulation?.value ?? 'Idle',
      level: simulation?.level ?? 'idle',
      pulse: simulation?.value?.toLowerCase() === 'active',
    },
  ];

  return groups;
}

function formatClock(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

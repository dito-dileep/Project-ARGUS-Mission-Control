import { useEffect, useMemo, useState } from 'react';
import { useCore } from '@core/state/hooks';
import { RENDERER_SERVICE_ID, type RendererService } from '@core/rendering';
import { GLOBE_SERVICE_ID, type GlobeService } from '@modules/globe/globe-plugin';
import { asLayerId } from '@modules/globe/types/ids';
import { ORBIT_TIME_SERVICE_ID } from '@modules/orbit/configuration/defaults';
import {
  SimulationClock,
  type SimulationClockSnapshot,
} from '@modules/orbit/time/simulation-clock';
import styles from './MissionExperience.module.css';

type Mission = {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly position: readonly [number, number, number];
  readonly velocity: string;
  readonly altitude: string;
  readonly status: 'NOMINAL' | 'ACQUIRING' | 'PRIORITY';
  readonly color: 'cyan' | 'violet' | 'gold';
};

const MISSIONS: readonly Mission[] = [
  { id: 'argus-iss', name: 'ISS / ZARYA', code: 'LEO-25544', position: [78.4, 18.1, 408_000], velocity: '7.66 km/s', altitude: '408 km', status: 'NOMINAL', color: 'cyan' },
  { id: 'argus-aurora', name: 'AURORA-7', code: 'POL-019', position: [-104.8, 39.7, 705_000], velocity: '7.51 km/s', altitude: '705 km', status: 'ACQUIRING', color: 'violet' },
  { id: 'argus-atlas', name: 'ATLAS RELAY', code: 'GEO-042', position: [72.9, 2.4, 35_786_000], velocity: '3.07 km/s', altitude: '35,786 km', status: 'PRIORITY', color: 'gold' },
];

function formatTime(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'UTC',
  }).format(date);
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(date).toUpperCase();
}

/** A lightweight operational layer: demo beacons, camera focus, and daylight controls. */
export function MissionExperience(): React.JSX.Element {
  const core = useCore();
  const clock = core.getServices().get<SimulationClock>(ORBIT_TIME_SERVICE_ID);
  const [selected, setSelected] = useState(MISSIONS[0].id);
  const [gridEnabled, setGridEnabled] = useState(false);
  const [timeOffset, setTimeOffset] = useState(0);
  const [expanded, setExpanded] = useState(true);
  const [clockSnapshot, setClockSnapshot] = useState<SimulationClockSnapshot>(() =>
    clock?.getSnapshot() ?? {
      currentTime: Date.now(),
      isPaused: false,
      accelerationFactor: 1,
    },
  );
  const activeMission = useMemo(() => MISSIONS.find((mission) => mission.id === selected) ?? MISSIONS[0], [selected]);
  const displayTime = new Date(clockSnapshot.currentTime);

  useEffect(() => {
    if (!clock) return undefined;
    setClockSnapshot(clock.getSnapshot());
    return clock.subscribe((snapshot) => {
      setClockSnapshot(snapshot);
      const offsetFromLive = (snapshot.currentTime - Date.now()) / 3_600_000;
      setTimeOffset(Math.round(Math.min(12, Math.max(-12, offsetFromLive)) * 4) / 4);
    });
  }, [clock]);

  useEffect(() => {
    const renderer = core.getServices().get<RendererService>(RENDERER_SERVICE_ID);
    let retry: number | undefined;
    const seed = (): void => {
      const service = renderer?.getService();
      if (!service?.isReady()) {
        retry = window.setTimeout(seed, 350);
        return;
      }
      for (const mission of MISSIONS) {
        service.addObject({ id: mission.id, name: mission.name, metadata: { mission: mission.code } }, mission.position);
      }
    };
    seed();
    return () => {
      if (retry) window.clearTimeout(retry);
      const service = renderer?.getService();
      for (const mission of MISSIONS) service?.removeObject(mission.id);
    };
  }, [core]);

  const focusMission = (mission: Mission): void => {
    setSelected(mission.id);
    core.getServices().get<GlobeService>(GLOBE_SERVICE_ID)
      ?.getEngine()
      ?.focusOnPosition(mission.position[0], mission.position[1], Math.max(mission.position[2] * 2.6, 1_200_000), 1350)
      .catch(() => undefined);
  };

  const toggleGrid = (): void => {
    const next = !gridEnabled;
    setGridEnabled(next);
    core.getServices().get<GlobeService>(GLOBE_SERVICE_ID)?.getEngine()?.layers().setEnabled(asLayerId('grid'), next);
  };

  const returnHome = (): void => {
    core.getServices().get<GlobeService>(GLOBE_SERVICE_ID)?.getEngine()?.flyHome(1250).catch(() => undefined);
  };

  const setDaylightOffset = (offset: number): void => {
    setTimeOffset(offset);
    clock?.setTime(Date.now() + offset * 3_600_000);
    clock?.pause();
  };

  const resetLiveTime = (): void => {
    setTimeOffset(0);
    clock?.setSpeed(1);
    clock?.setTime(Date.now());
    clock?.resume();
  };

  return (
    <section className={styles.experience} aria-label="Orbital mission experience">
      <div className={styles.starfield} aria-hidden="true" />

      <div className={styles.hero}>
        <p className={styles.kicker}><span className={styles.liveDot} /> ARGUS ORBITAL NETWORK</p>
        <h1>See the living<br /><em>planet</em> move.</h1>
        <p className={styles.intro}>A quiet window into the systems circling Earth. Select a mission, follow its signal, and fly through the network.</p>
        <div className={styles.heroActions}>
          <button type="button" className={styles.primaryAction} onClick={() => focusMission(activeMission)}>
            Track {activeMission.name}<span aria-hidden="true">↗</span>
          </button>
          <button type="button" className={styles.ghostAction} onClick={returnHome} aria-label="Reset view">Reset view</button>
        </div>
      </div>

      <aside className={styles.missionCard} data-open={expanded}>
        <button type="button" className={styles.cardHeader} onClick={() => setExpanded((open) => !open)} aria-expanded={expanded}>
          <span><i /> DEMO CONSTELLATION</span><b>{expanded ? '−' : '+'}</b>
        </button>
        {expanded && <div className={styles.missionList}>
          {MISSIONS.map((mission, index) => (
            <button key={mission.id} type="button" className={styles.mission} data-selected={mission.id === selected} aria-pressed={mission.id === selected} onClick={() => focusMission(mission)}>
              <span className={styles.missionIndex}>0{index + 1}</span>
              <span className={styles.missionName}><strong>{mission.name}</strong><small>{mission.code} · {mission.altitude}</small></span>
              <span className={styles.signal} data-color={mission.color}><i /><i /><i /></span>
            </button>
          ))}
        </div>}
        {expanded && <>
          <div className={styles.cardFoot}>
            <span>03 DEMO TRACKS</span>
            <span>{activeMission.status} · {activeMission.velocity}</span>
          </div>
          <div className={styles.timeControl}>
            <div className={styles.timeHeader}>
              <span>MISSION TIME / UTC</span>
              <time dateTime={displayTime.toISOString()}>{formatTime(displayTime)}Z</time>
            </div>
            <div className={styles.timePlayback}>
              <button
                type="button"
                onClick={() => (clockSnapshot.isPaused ? clock?.resume() : clock?.pause())}
                aria-label={clockSnapshot.isPaused ? 'Resume simulation clock' : 'Pause simulation clock'}
                aria-pressed={!clockSnapshot.isPaused}
              >
                {clockSnapshot.isPaused ? 'RESUME' : 'PAUSE'}
              </button>
              <label>
                <span>RATE</span>
                <select
                  aria-label="Simulation speed"
                  value={clockSnapshot.accelerationFactor}
                  onChange={(event) => clock?.setSpeed(Number(event.currentTarget.value))}
                >
                  <option value={1}>1×</option>
                  <option value={60}>60×</option>
                  <option value={3600}>3600×</option>
                </select>
              </label>
            </div>
            <input
              className={styles.timeSlider}
              type="range"
              min="-12"
              max="12"
              step="0.25"
              value={timeOffset}
              aria-label="Scrub simulation time relative to live UTC"
              aria-valuetext={`${timeOffset === 0 ? 'Live' : `${timeOffset > 0 ? '+' : ''}${timeOffset} hours`} · ${formatDate(displayTime)} ${formatTime(displayTime)} UTC`}
              onChange={(event) => setDaylightOffset(Number(event.currentTarget.value))}
            />
            <div className={styles.timeScale}>
              <span>−12H</span><span>NOW</span><span>+12H</span>
              <button type="button" onClick={resetLiveTime}>LIVE</button>
            </div>
          </div>
        </>}
      </aside>

      <div className={styles.telemetry}>
        <div className={styles.readout}><span>SIMULATION UTC</span><strong>{formatTime(displayTime)}</strong><small>{formatDate(displayTime)}</small></div>
        <div className={styles.readout}><span>DEMO SIGNAL</span><strong>NOMINAL</strong><small>SIMULATED FEED</small></div>
        <div className={styles.readout}><span>DEMO TARGETS</span><strong>03</strong><small>STATIC ORBITAL SAMPLE</small></div>
      </div>

      <div className={styles.controlCluster}>
        <button type="button" className={styles.control} data-active={gridEnabled} onClick={toggleGrid} aria-pressed={gridEnabled}><span className={styles.gridIcon} /> Grid</button>
        <button type="button" className={styles.control} onClick={() => core.getServices().get<GlobeService>(GLOBE_SERVICE_ID)?.getEngine()?.focusEarth(1000).catch(() => undefined)}>Focus Earth</button>
      </div>
    </section>
  );
}

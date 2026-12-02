import { useEffect, useState } from 'react';
import { useCore } from '@core/state/hooks';
import {
  MISSION_BOOT_SERVICE_ID,
  type MissionBootService,
} from '@core/mission/mission-plugin';
import type { MissionBootSnapshot } from '@core/mission/mission-boot';

const DEFAULT: MissionBootSnapshot = {
  phase: 'boot',
  label: 'Boot sequence',
  progress: 0,
  ready: false,
};

export function useMissionStatus(): MissionBootSnapshot {
  const core = useCore();
  const [snapshot, setSnapshot] = useState<MissionBootSnapshot>(DEFAULT);

  useEffect(() => {
    const service = core.getServices().get<MissionBootService>(MISSION_BOOT_SERVICE_ID);
    if (!service) return undefined;
    setSnapshot(service.getSnapshot());
    return service.subscribe(setSnapshot);
  }, [core]);

  return snapshot;
}

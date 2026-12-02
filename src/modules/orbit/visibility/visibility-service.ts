export interface VisibilitySnapshot {
  readonly objectId: string;
  readonly visible: boolean;
  readonly reason: 'line-of-sight' | 'eclipse' | 'horizon' | 'unknown';
}

export class VisibilityService {
  public evaluateVisibility(objectId: string, altitudeM: number): VisibilitySnapshot {
    const visible = altitudeM > 0;
    return {
      objectId,
      visible,
      reason: visible ? 'line-of-sight' : 'unknown',
    };
  }
}

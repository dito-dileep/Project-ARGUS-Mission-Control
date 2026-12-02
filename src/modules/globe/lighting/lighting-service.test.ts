import { describe, expect, it } from 'vitest';
import { sunDirectionAt } from './lighting-service';

describe('sunDirectionAt', () => {
  it('places the subsolar point near Greenwich at equinox solar noon', () => {
    const direction = sunDirectionAt(Date.parse('2024-03-20T12:07:00Z') / 1000);

    expect(direction[0]).toBeGreaterThan(0.999);
    expect(Math.abs(direction[1])).toBeLessThan(0.005);
    expect(Math.abs(direction[2])).toBeLessThan(0.005);
  });

  it('returns the expected solar declination at the solstices', () => {
    const summer = sunDirectionAt(Date.parse('2024-06-20T20:51:00Z') / 1000);
    const winter = sunDirectionAt(Date.parse('2024-12-21T09:20:00Z') / 1000);

    expect(summer[2]).toBeCloseTo(0.398, 2);
    expect(winter[2]).toBeCloseTo(-0.398, 2);
  });

  it('returns a normalized ECEF direction throughout the year', () => {
    for (const date of [
      '2024-01-01T00:00:00Z',
      '2024-04-01T12:00:00Z',
      '2024-07-01T18:00:00Z',
      '2024-10-01T06:00:00Z',
    ]) {
      const direction = sunDirectionAt(Date.parse(date) / 1000);
      const magnitude = Math.hypot(...direction);

      expect(magnitude).toBeCloseTo(1, 12);
    }
  });
});

/**
 * Lighting — sun direction, ambient term, day/night cycle.
 *
 * The engine does NOT bake lighting into shaders per-frame; shaders
 * read uniforms updated once per frame. The LightingService owns the
 * authoritative state (sun direction, ambient, intensity) and emits
 * events when it changes so layers can re-cache shaders if needed.
 *
 * For Earth E1 we ship a *simple* model:
 *   - one directional "sun" light (parallel rays, no shadows)
 *   - one ambient term (uniform)
 *   - a continuous "time" slider that drives the sun's position
 *
 * Phase E2 will add:
 *   - shadow mapping
 *   - physically-based atmospheric scattering (Preetham / Hosek-Wilkie)
 */

import { asEventName } from '../../../core/ids';
import type { EventBus } from '../../../core/event-bus';
import type { Logger } from '../../../core/logger';
import type { Vec3 } from '../math/vec3';
import { normalize } from '../math/vec3';
import { Emitter } from '../utilities/emitter';

export interface LightingUniforms {
  /** Sun direction in ECEF (unit vector, pointing FROM the surface TOWARDS the sun). */
  readonly sunDirectionEcef: Vec3;
  /** Ambient colour. */
  readonly ambientColor: readonly [number, number, number];
  /** Ambient scalar. */
  readonly ambientIntensity: number;
  /** Sun scalar. */
  readonly sunIntensity: number;
}

export interface LightingSnapshot {
  readonly sunDirectionEcef: Vec3;
  readonly ambientColor: readonly [number, number, number];
  readonly ambientIntensity: number;
  readonly sunIntensity: number;
  readonly utcSeconds: number;
}

export type LightingListener = (snapshot: LightingSnapshot) => void;

const SECONDS_PER_DAY = 86_400;

/**
 * Compute the sun's ECEF unit direction for a given UTC time.
 *
 * Uses a simplified solar position model:
 *   1. Mean longitude of the Sun (degrees).
 *   2. Mean anomaly.
 *   3. Equation of centre.
 *   4. Ecliptic longitude.
 *   5. Obliquity of the ecliptic.
 *   6. Right ascension + declination.
 *   7. Greenwich mean sidereal time.
 *   8. Hour angle.
 *   9. ECEF direction via sub-solar point.
 *
 * This simplified model is intended for visual lighting, not precise
 * astronomical or navigational calculations.
 */
export function sunDirectionAt(utcSeconds: number): Vec3 {
  const jd = utcSeconds / SECONDS_PER_DAY + 2440587.5; // unix → Julian.
  const n = jd - 2451545.0;                             // days since J2000.
  const L = (280.460 + 0.9856474 * n) % 360;            // mean longitude.
  const g = ((357.528 + 0.9856003 * n) % 360) * (Math.PI / 180); // mean anomaly.
  const lambda = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * (Math.PI / 180);
  const epsilon = 23.439 * (Math.PI / 180);             // obliquity.
  const sinLambda = Math.sin(lambda);
  const cosLambda = Math.cos(lambda);
  // Declination.
  const sinDelta = sinLambda * Math.sin(epsilon);
  const delta = Math.asin(sinDelta);
  const cosDelta = Math.cos(delta);
  // Right ascension.
  const ra = Math.atan2(Math.cos(epsilon) * sinLambda, cosLambda);
  // Greenwich mean sidereal time (hours).
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  const gmstRad = gmst * 15 * (Math.PI / 180);
  // Sub-solar point longitude.
  const subSolarLon = ra - gmstRad;
  // ECEF unit vector pointing from Earth centre to sub-solar point.
  const x = cosDelta * Math.cos(subSolarLon);
  const y = cosDelta * Math.sin(subSolarLon);
  const z = sinDelta;
  return normalize([x, y, z]);
}

export interface LightingServiceOptions {
  readonly bus: EventBus;
  readonly logger: Logger;
  readonly initialUtcSeconds?: number;
  readonly ambientColor?: readonly [number, number, number];
  readonly ambientIntensity?: number;
  readonly sunIntensity?: number;
  /** Sun direction override; if omitted, sun position is time-driven. */
  readonly fixedSunDirectionEcef?: Vec3;
}

export class LightingService {
  private readonly bus: EventBus;
  private readonly logger: Logger;
  private utcSeconds: number;
  private ambientColor: readonly [number, number, number];
  private ambientIntensity: number;
  private sunIntensity: number;
  private fixedSun: Vec3 | undefined;
  private readonly emitter = new Emitter<LightingSnapshot>();

  public constructor(options: LightingServiceOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.utcSeconds = options.initialUtcSeconds ?? Date.now() / 1000;
    this.ambientColor = options.ambientColor ?? [0.18, 0.22, 0.32];
    this.ambientIntensity = options.ambientIntensity ?? 0.35;
    this.sunIntensity = options.sunIntensity ?? 1.0;
    this.fixedSun = options.fixedSunDirectionEcef;
  }

  public snapshot(): LightingSnapshot {
    return {
      sunDirectionEcef: this.currentSunDirection(),
      ambientColor: this.ambientColor,
      ambientIntensity: this.ambientIntensity,
      sunIntensity: this.sunIntensity,
      utcSeconds: this.utcSeconds,
    };
  }

  public uniforms(): LightingUniforms {
    const s = this.snapshot();
    return {
      sunDirectionEcef: s.sunDirectionEcef,
      ambientColor: s.ambientColor,
      ambientIntensity: s.ambientIntensity,
      sunIntensity: s.sunIntensity,
    };
  }

  public setUtcSeconds(utc: number): void {
    this.utcSeconds = utc;
    this.publish();
  }

  public setAmbient(color: readonly [number, number, number], intensity: number): void {
    this.ambientColor = color;
    this.ambientIntensity = intensity;
    this.publish();
  }

  public setSunIntensity(intensity: number): void {
    this.sunIntensity = intensity;
    this.publish();
  }

  public setFixedSun(direction: Vec3 | undefined): void {
    this.fixedSun = direction ? normalize(direction) : undefined;
    this.publish();
  }

  public onChange(listener: LightingListener): () => void {
    return this.emitter.on(listener);
  }

  /** Compute the current sun direction — fixed override or time-driven. */
  public currentSunDirection(): Vec3 {
    return this.fixedSun ?? sunDirectionAt(this.utcSeconds);
  }

  /** Compute the local "solar elevation" angle at a geodetic position.
   *  Useful for terminator visualisation and module UI. */
  public solarElevationAt(latitudeRadians: number, longitudeRadians: number): number {
    const sun = this.currentSunDirection();
    const cosLat = Math.cos(latitudeRadians);
    const sinLat = Math.sin(latitudeRadians);
    const cosLon = Math.cos(longitudeRadians);
    const sinLon = Math.sin(longitudeRadians);
    const surfaceNormal: Vec3 = [cosLat * cosLon, cosLat * sinLon, sinLat];
    return Math.asin(
      surfaceNormal[0] * sun[0] +
      surfaceNormal[1] * sun[1] +
      surfaceNormal[2] * sun[2],
    );
  }

  private publish(): void {
    const s = this.snapshot();
    this.emitter.emit(s);
    try {
      this.bus.publish(asEventName('earth:lighting-changed'), s as never);
    } catch (cause) {
      this.logger.warning(`LightingService publish failed: ${String(cause)}`);
    }
  }
}
/**
 * Event map emitted by the Earth engine on the core bus.
 *
 * Every domain event the module publishes is enumerated here so the
 * CoreEngine's `EventBus` gives consumers full TypeScript payload
 * safety. Module-private events (e.g. internal frame scheduling) are
 * intentionally NOT here — they live behind the `EarthEngine`
 * service's listener API.
 */

import type { RenderableId } from './ids';
import type { Vec3 } from '../math/vec3';
import type { Geodetic } from '../geo/wgs84';
import type { Quat } from '../math/quat';

export interface EarthEventMap extends Record<string, unknown[]> {
  /** Engine started — first frame is about to be requested. */
  'earth:started': [];
  /** Engine stopped — renderer disposed. */
  'earth:stopped': [];
  /** Globe fully ready for mission control. */
  'globe:ready': [import('../globe-status').GlobeStatusSnapshot];
  /** Globe status phase changed. */
  'globe:status-changed': [import('../globe-status').GlobeStatusSnapshot];
  /** Camera state changed (position, orientation, FOV). */
  'earth:camera-changed': [CameraState];
  /** A camera transition completed. */
  'earth:camera-transition-finished': [string];
  /** Layer enabled. */
  'earth:layer-enabled': [string];
  /** Layer disabled. */
  'earth:layer-disabled': [string];
  /** All layers reordered. */
  'earth:layer-order-changed': [ReadonlyArray<string>];
  /** User picked a renderable. */
  'earth:selection-changed': [RenderableId | null];
  /** Pointer is hovering over a renderable. */
  'earth:hover-changed': [RenderableId | null];
  /** Frame rendered — payload = ms since previous frame. */
  'earth:frame-rendered': [number];
  /** Render target resized — payload = new pixel dimensions. */
  'earth:resized': [{ readonly width: number; readonly height: number }];
  /** Engine reported an error — payload = error kind + message. */
  'earth:error': [string, string];
}

/** Camera state snapshot — matches `CameraController.snapshot()`. */
export interface CameraState {
  readonly positionEcef: Vec3;
  readonly orientation: Quat;
  readonly fovYRadians: number;
  readonly nearMeters: number;
  readonly farMeters: number;
  readonly targetEcef: Vec3;
}

export interface SelectionEvent {
  readonly id: RenderableId;
  readonly hitPointEcef: Vec3;
  readonly hitGeodetic: Geodetic;
  readonly timestamp: number;
}

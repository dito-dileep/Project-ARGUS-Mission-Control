/**
 * Branded ID types used across the Earth engine.
 *
 * Following the ARGUS convention: primitive-looking types that the
 * compiler refuses to cross-substitute.
 */

export type LayerId = string & { readonly __brand: 'LayerId' };
export type RenderableId = string & { readonly __brand: 'RenderableId' };
export type CameraPresetId = string & { readonly __brand: 'CameraPresetId' };
export type SelectionId = string & { readonly __brand: 'SelectionId' };
export type ShaderId = string & { readonly __brand: 'ShaderId' };

export function asLayerId(value: string): LayerId {
  return value as LayerId;
}
export function asRenderableId(value: string): RenderableId {
  return value as RenderableId;
}
export function asCameraPresetId(value: string): CameraPresetId {
  return value as CameraPresetId;
}
export function asSelectionId(value: string): SelectionId {
  return value as SelectionId;
}
export function asShaderId(value: string): ShaderId {
  return value as ShaderId;
}

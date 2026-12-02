/**
 * Imagery provider registry — maps logical source names to Cesium-compatible
 * URL template configurations. No API keys or Cesium Ion tokens required.
 */

export interface ImageryProviderConfig {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly maximumLevel?: number;
  readonly credit?: string;
}

/** Sentinel-2 cloudless mosaic via EOX (no token). */
export const SENTINEL2_IMAGERY: ImageryProviderConfig = {
  id: 'sentinel2',
  label: 'Sentinel-2 Cloudless',
  url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg',
  maximumLevel: 15,
  credit: 'Sentinel-2 cloudless by EOX',
};

const REGISTRY = new Map<string, ImageryProviderConfig>([
  [SENTINEL2_IMAGERY.id, SENTINEL2_IMAGERY],
]);

export function getImageryProvider(id: string): ImageryProviderConfig | undefined {
  return REGISTRY.get(id);
}

export function registerImageryProvider(config: ImageryProviderConfig): () => void {
  REGISTRY.set(config.id, config);
  return () => REGISTRY.delete(config.id);
}

export function listImageryProviders(): ReadonlyArray<ImageryProviderConfig> {
  return Array.from(REGISTRY.values());
}

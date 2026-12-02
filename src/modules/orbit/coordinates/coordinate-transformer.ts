import type { CartesianCoordinate, GeodeticCoordinate } from './coordinate-types';

export class CoordinateTransformer {
  public static toGeodetic(position: CartesianCoordinate): GeodeticCoordinate {
    const radius = Math.sqrt(position.x * position.x + position.y * position.y + position.z * position.z);
    const latitudeDeg = Math.atan2(position.z, Math.sqrt(position.x * position.x + position.y * position.y)) * (180 / Math.PI);
    const longitudeDeg = Math.atan2(position.y, position.x) * (180 / Math.PI);
    return {
      latitudeDeg,
      longitudeDeg,
      altitudeM: radius - 6378137,
    };
  }

  public static toCartesian(geodetic: GeodeticCoordinate): CartesianCoordinate {
    const latRad = geodetic.latitudeDeg * (Math.PI / 180);
    const lonRad = geodetic.longitudeDeg * (Math.PI / 180);
    const cosLat = Math.cos(latRad);
    const sinLat = Math.sin(latRad);
    const cosLon = Math.cos(lonRad);
    const sinLon = Math.sin(lonRad);
    const radius = geodetic.altitudeM + 6378137;

    return {
      x: radius * cosLat * cosLon,
      y: radius * cosLat * sinLon,
      z: radius * sinLat,
    };
  }
}

export interface CartesianCoordinate {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface GeodeticCoordinate {
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  readonly altitudeM: number;
}

export interface EcefCoordinate extends CartesianCoordinate {}
export interface EciCoordinate extends CartesianCoordinate {}

export interface CoordinateTransform {
  readonly from: string;
  readonly to: string;
  readonly transform: (value: CartesianCoordinate) => CartesianCoordinate;
}

export interface CoordinateFrame {
  readonly id: string;
  readonly name: string;
  readonly description: string;
}

export const COORDINATE_FRAMES: ReadonlyArray<CoordinateFrame> = [
  {
    id: 'ecef',
    name: 'ECEF',
    description: 'Earth-centered Earth-fixed coordinates.',
  },
  {
    id: 'eci',
    name: 'ECI',
    description: 'Earth-centered inertial coordinates.',
  },
  {
    id: 'geodetic',
    name: 'Geodetic',
    description: 'Latitude, longitude, and altitude.',
  },
];

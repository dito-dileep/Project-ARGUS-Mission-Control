export const DEFAULT_PROPAGATION_CONFIGURATION = {
    defaultDeltaTimeMs: 1000,
    defaultReferenceFrame: 'argus.frame.eci',
    allowHotSwap: true,
    maxPredictionHorizonMs: 86400000,
    physicsConstants: {
        muEarth: 398600.4418,
        earthRadiusM: 6378137,
    },
    atmosphereModel: 'none',
    gravityModel: 'central-point-mass',
};

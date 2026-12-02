/**
 * SpaceObject — generic model for every object that can exist in space.
 *
 * The system intentionally treats this as a domain model rather than a
 * rendering model. Objects may represent satellites, stations, planets,
 * moons, launch vehicles, or future ARGUS spacecraft without any hardcoded
 * assumptions about their behavior. The architecture keeps identity,
 * spatial state, lifecycle, health, and metadata separated so the model can
 * evolve without breaking existing consumers.
 */
/**
 * Classification of space objects. Extensible enum.
 */
export const SPACE_OBJECT_CLASSIFICATIONS = {
    SATELLITE: 'satellite',
    SPACE_STATION: 'space-station',
    CUBESAT: 'cubesat',
    PLANET: 'planet',
    MOON: 'moon',
    LAUNCH_VEHICLE: 'launch-vehicle',
    GROUND_STATION: 'ground-station',
    DEBRIS: 'debris',
    ARGUS_SPACECRAFT: 'argus-spacecraft',
    UNKNOWN_OBJECT: 'unknown-object',
    EXPERIMENTAL_VEHICLE: 'experimental-vehicle',
    ASTEROID: 'asteroid',
};
/**
 * Health state of an object (operational, degraded, defunct, etc).
 */
export const HEALTH_STATES = {
    OPERATIONAL: 'operational',
    DEGRADED: 'degraded',
    CONTINGENCY: 'contingency',
    DEFUNCT: 'defunct',
    UNKNOWN: 'unknown',
};
/**
 * Component-level health statuses. This keeps health architecture explicit
 * without forcing a specific implementation strategy.
 */
export const HEALTH_COMPONENT_STATES = {
    NOMINAL: 'nominal',
    DEGRADED: 'degraded',
    OFFLINE: 'offline',
    UNKNOWN: 'unknown',
};
/**
 * Create an immutable SpaceObject from a builder.
 */
export function createSpaceObject(builder) {
    const now = Date.now();
    return {
        id: builder.id,
        classification: builder.classification,
        identity: builder.identity,
        spatialState: builder.spatialState,
        lifecycleState: builder.lifecycleState ?? 'created',
        status: builder.status ?? 'nominal',
        referenceFrame: builder.referenceFrame ?? 'argus.frame.eci',
        orbitalElements: builder.orbitalElements,
        stateVector: builder.stateVector,
        propagatorId: builder.propagatorId,
        health: {
            power: builder.health?.power ?? 'nominal',
            communications: builder.health?.communications ?? 'nominal',
            navigation: builder.health?.navigation ?? 'nominal',
            payload: builder.health?.payload ?? 'nominal',
            thermal: builder.health?.thermal ?? 'nominal',
            overall: builder.health?.overall ?? 'operational',
        },
        ownership: {
            owner: builder.ownership?.owner ?? builder.identity.owner,
            launchDate: builder.ownership?.launchDate,
            decommissionDate: builder.ownership?.decommissionDate,
            tags: builder.ownership?.tags ?? builder.identity.tags,
        },
        visualMetadata: builder.visualMetadata ?? {},
        telemetrySubscriptions: builder.telemetrySubscriptions ?? [],
        createdAt: now,
        updatedAt: now,
        metadata: builder.metadata ?? {},
    };
}

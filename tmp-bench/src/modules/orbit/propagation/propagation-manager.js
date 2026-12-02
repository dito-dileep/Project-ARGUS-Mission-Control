import { asEventName } from '../../../core/ids';
export class PropagationManager {
    propagators = new Map();
    assignments = new Map();
    bus;
    logger;
    lastPropagationAt;
    lastPredictionAt;
    constructor(options) {
        this.bus = options.bus;
        this.logger = options.logger;
    }
    register(propagator) {
        this.propagators.set(propagator.id, propagator);
        this.logger?.debug(`Registered propagator "${propagator.name}".`);
    }
    unregister(id) {
        const propagator = this.propagators.get(id);
        if (!propagator)
            return undefined;
        propagator.dispose();
        this.propagators.delete(id);
        return propagator;
    }
    list() {
        return Array.from(this.propagators.values());
    }
    get(id) {
        return this.propagators.get(id);
    }
    assign(object, propagatorId, enabled = true) {
        this.assignments.set(object.id, {
            objectId: object.id,
            propagatorId,
            enabled,
        });
    }
    enable(objectId) {
        const assignment = this.assignments.get(objectId);
        if (!assignment)
            return;
        this.assignments.set(objectId, { ...assignment, enabled: true });
    }
    disable(objectId) {
        const assignment = this.assignments.get(objectId);
        if (!assignment)
            return;
        this.assignments.set(objectId, { ...assignment, enabled: false });
    }
    removeAssignment(objectId) {
        this.assignments.delete(objectId);
    }
    async updateActive(context) {
        const results = [];
        for (const [objectId, assignment] of this.assignments.entries()) {
            if (!assignment.enabled)
                continue;
            const propagator = this.propagators.get(assignment.propagatorId);
            if (!propagator)
                continue;
            const state = this.buildMotionState(objectId, context);
            const nextState = propagator.propagate(state, context);
            this.lastPropagationAt = Date.now();
            results.push({
                objectId,
                propagatorId: assignment.propagatorId,
                timestamp: nextState.timestamp,
                state: nextState,
            });
            this.bus?.publish(asEventName('orbit:propagation:updated'), {
                kind: 'orbit:propagation:updated',
                objectId,
                propagatorId: assignment.propagatorId,
                timestamp: Date.now(),
                state: nextState,
            });
        }
        return results;
    }
    async predict(objectId, context) {
        const assignment = this.assignments.get(objectId);
        if (!assignment)
            return undefined;
        const propagator = this.propagators.get(assignment.propagatorId);
        if (!propagator)
            return undefined;
        const state = this.buildMotionState(objectId, context);
        const predicted = propagator.predict(state, context);
        this.lastPredictionAt = Date.now();
        this.bus?.publish(asEventName('orbit:prediction:completed'), {
            kind: 'orbit:prediction:completed',
            objectId,
            timestamp: Date.now(),
            state: predicted,
        });
        return predicted;
    }
    getDiagnostics() {
        return {
            registeredPropagators: this.propagators.size,
            activeAssignments: this.assignments.size,
            enabledAssignments: Array.from(this.assignments.values()).filter((entry) => entry.enabled).length,
            lastPropagationAt: this.lastPropagationAt,
            lastPredictionAt: this.lastPredictionAt,
        };
    }
    health() {
        if (this.propagators.size === 0) {
            return {
                status: 'warning',
                message: 'No propagators registered.',
            };
        }
        return {
            status: 'healthy',
            message: `Registered ${this.propagators.size} propagators.`,
        };
    }
    buildMotionState(objectId, context) {
        return {
            position: { x: 0, y: 0, z: 0 },
            velocity: { x: 0, y: 0, z: 0 },
            acceleration: { x: 0, y: 0, z: 0 },
            orientation: { roll: 0, pitch: 0, yaw: 0 },
            angularVelocity: { x: 0, y: 0, z: 0 },
            referenceFrame: context.referenceFrame,
            timestamp: context.simulationTime,
            quality: {
                score: 1,
                source: objectId,
            },
        };
    }
}

export class BasePropagator {
    initialize(_context) {
        // no-op by default
    }
    propagate(state, context) {
        return this.predict(state, context);
    }
    reset() {
        // no-op by default
    }
    dispose() {
        // no-op by default
    }
    supports(_object) {
        return true;
    }
    health() {
        return {
            status: 'healthy',
            message: `${this.name} is available.`,
        };
    }
}

import { PropagationManager } from '../src/modules/orbit/propagation/propagation-manager.ts';
import { FixedPositionPropagator } from '../src/modules/orbit/propagation/fixed-position-propagator.ts';
const manager = new PropagationManager({});
manager.register(new FixedPositionPropagator());
for (let index = 0; index < 200; index += 1) {
    manager.assign({ id: `obj-${index}` }, 'argus.prop.fixed-position');
}
const context = {
    simulationTime: Date.now(),
    deltaTimeMs: 1000,
    referenceFrame: 'argus.frame.eci',
    coordinateTransformer: {},
    configuration: {
        defaultDeltaTimeMs: 1000,
        defaultReferenceFrame: 'argus.frame.eci',
        allowHotSwap: true,
        maxPredictionHorizonMs: 86400000,
        physicsConstants: {},
    },
    physicsConstants: {},
};
const start = Date.now();
for (let step = 0; step < 1000; step += 1) {
    await manager.updateActive(context);
}
const duration = Date.now() - start;
console.log(JSON.stringify({ iterations: 1000, durationMs: duration, avgPerStepMs: duration / 1000 }));

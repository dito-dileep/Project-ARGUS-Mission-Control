# Universal Propagation Framework

## Architecture report

The propagation framework is a generic, extensible foundation for advancing any moving object through simulation time. It separates the propagation algorithm from the objects that consume it and plugs into CHRONOS through the simulation loop.

## Public APIs

- Propagator
- PropagationContext
- MotionState
- PropagationManager
- BasePropagator
- FixedPositionPropagator
- LinearMotionPropagator

## MotionState design

MotionState keeps spatial state separate from simulation metadata. Position, velocity, acceleration, orientation, angular velocity, and reference frame are explicit fields; timestamp and quality data remain distinct.

## Propagation lifecycle

1. Register one or more propagators.
2. Assign a propagator to a space object.
3. The CHRONOS simulation loop invokes the propagation system each tick.
4. PropagationManager advances the active assignments and publishes propagation events.

## Extension architecture

The framework exposes extension points for future work such as SGP4, TLE integration, N-body physics, atmospheric drag, solar radiation pressure, collision prediction, and ground-track prediction without requiring existing propagators to be rewritten.

## Phase P2 roadmap

- Add a richer default propagator registry.
- Introduce object-specific motion state resolution.
- Add prediction horizon and confidence metrics.
- Connect diagnostics to the central diagnostics service.

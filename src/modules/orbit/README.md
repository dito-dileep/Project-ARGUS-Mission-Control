# ARGUS Orbit Object System

## Scope

This module provides the foundation for every object that can exist in space.
It focuses on architecture, identity, lifecycle, registry, health, commands,
and event integration rather than rendering or orbital mechanics.

## Core design decisions

- Treat every orbital entity as a generic `SpaceObject` rather than a hardcoded satellite model.
- Keep identity and spatial state as distinct concerns.
- Let the object registry become the single source of truth.
- Publish lifecycle and state changes through the core event bus.
- Expose management actions through the shared command registry.

## Public API

- `createSpaceObject(builder)` for immutable object creation.
- `ObjectRegistry` for registration, querying, activation, deactivation, and removal.
- `registerOrbitCommands(registrar)` for command registration.
- `orbitPlugin` for lifecycle integration with the plugin system.

## Future extension points

- Add orbital propagation services and coordinate transforms.
- Add persistence and historical replay.
- Add visibility and ground-track services.
- Add more specialized object subtypes without changing the base model.

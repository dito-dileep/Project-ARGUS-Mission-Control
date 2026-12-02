export * from './types';
export { ObjectRegistry } from './object-registry';
export { ObjectFactory, objectFactory } from './object-factory';
export { ObjectSelectionService } from './object-selection';
export { SpatialIndex } from './spatial-index';
export { queryObjects, groupByType, countByType } from './object-queries';
export type { ObjectQueryFilter } from './object-queries';
export { objectsPlugin, OBJECT_SERVICE_ID, OBJECT_SELECTION_SERVICE_ID } from './objects-plugin';
export { registerObjectCommands } from './object-commands';

/**
 * Public surface of the persistence subsystem.
 */

export {
  PersistenceServiceImpl,
  PersistenceBucketImpl,
  createPersistenceService,
} from './persistence-service';
export {
  persistencePlugin,
  PERSISTENCE_PLUGIN_ID,
  PERSISTENCE_SERVICE_ID,
} from './persistence-plugin';
export { LocalStoragePersistence } from './local-storage-backend';
export {
  LayoutPersistence,
  snapshotLayout,
} from './layout-persistence';
export type {
  PersistedLayout,
  PersistedTheme,
  PersistedDock,
  PersistedSidebar,
  PersistedWindow,
  PersistedWorkspace,
  LayoutPersistenceOptions,
} from './layout-persistence';
export { asPersistenceNamespace } from './types';
export type {
  PersistenceBackend,
  PersistenceBucket,
  PersistenceError,
  PersistenceListener,
  PersistenceNamespace,
  PersistenceResult,
  PersistenceService,
  PersistenceServiceOptions,
  PersistenceEventMap,
} from './types';
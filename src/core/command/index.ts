/**
 * Public surface of the command subsystem.
 */

export { CommandRegistry } from './command-registry';
export type {
  Command,
  CommandContext,
  CommandError,
  CommandMetadata,
  CommandEventMap,
  StoreDirectory,
} from './types';

import type { ReactNode } from 'react';

/**
 * Available UI themes. v0.1 ships only 'dark'.
 * Future versions may extend this enum without consumer changes.
 */
export type ThemeMode = 'dark' | 'light';

/**
 * Currently active theme. v0.1 is dark-only by spec.
 */
export const THEME: ThemeMode = 'dark';

/**
 * Optional React context provider slot — kept here so the configuration
 * layer is the single place future providers (theme, auth, telemetry) plug in.
 */
export interface ConfigProviderProps {
  readonly children: ReactNode;
}
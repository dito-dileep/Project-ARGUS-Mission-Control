/**
 * Built-in themes — UI chrome only. Earth renderer is theme-independent.
 */

import { DARK_THEME_ID, LIGHT_THEME_ID } from './types';
import type { ThemeDefinition } from './types';

/** Mission Dark — deep space blacks, restrained accent, premium contrast. */
export const DARK_THEME: ThemeDefinition = {
  id: DARK_THEME_ID,
  name: 'Mission Dark',
  mode: 'dark',
  tokens: {
    'bg-base': '#020305',
    'bg-canvas': '#040608',
    'bg-surface': 'rgba(12, 14, 18, 0.85)',
    'bg-elevated': 'rgba(18, 20, 26, 0.92)',
    'bg-overlay': 'rgba(2, 3, 5, 0.62)',

    'border-subtle': 'rgba(255, 255, 255, 0.04)',
    'border-default': 'rgba(255, 255, 255, 0.08)',
    'border-strong': 'rgba(255, 255, 255, 0.12)',
    'border-accent': 'rgba(140, 160, 180, 0.22)',

    'text-primary': '#f0f2f5',
    'text-secondary': '#8b939e',
    'text-tertiary': '#565e6a',
    'text-disabled': '#3a404a',
    'text-inverse': '#020305',

    'accent': '#8ca4b4',
    'accent-strong': '#a8bcc8',
    'accent-muted': 'rgba(140, 164, 180, 0.10)',

    'status-ok': '#5cb888',
    'status-warn': '#c49a58',
    'status-error': '#c47070',
    'status-info': '#8ca4b4',
    'status-progress': '#a8bcc8',

    'bg-input': 'rgba(255, 255, 255, 0.04)',
    'bg-input-hover': 'rgba(255, 255, 255, 0.07)',
    'bg-hover': 'rgba(255, 255, 255, 0.05)',
    'bg-active': 'rgba(140, 164, 180, 0.12)',
    'text-muted': '#6a7280',
  },
};

/** Daylight — warm Apple-quality light, soft shadows, never pure white. */
export const LIGHT_THEME: ThemeDefinition = {
  id: LIGHT_THEME_ID,
  name: 'Daylight',
  mode: 'light',
  tokens: {
    'bg-base': '#e8eaee',
    'bg-canvas': '#f0f1f4',
    'bg-surface': 'rgba(252, 252, 253, 0.88)',
    'bg-elevated': 'rgba(255, 255, 255, 0.94)',
    'bg-overlay': 'rgba(24, 28, 36, 0.24)',

    'border-subtle': 'rgba(24, 28, 36, 0.06)',
    'border-default': 'rgba(24, 28, 36, 0.10)',
    'border-strong': 'rgba(24, 28, 36, 0.16)',
    'border-accent': 'rgba(80, 96, 112, 0.22)',

    'text-primary': '#181c24',
    'text-secondary': '#505868',
    'text-tertiary': '#788498',
    'text-disabled': '#b4bac4',
    'text-inverse': '#fcfcfd',

    'accent': '#506070',
    'accent-strong': '#384858',
    'accent-muted': 'rgba(80, 96, 112, 0.08)',

    'status-ok': '#2a8a58',
    'status-warn': '#a87828',
    'status-error': '#a04040',
    'status-info': '#506070',
    'status-progress': '#384858',

    'bg-input': 'rgba(24, 28, 36, 0.04)',
    'bg-input-hover': 'rgba(24, 28, 36, 0.07)',
    'bg-hover': 'rgba(24, 28, 36, 0.05)',
    'bg-active': 'rgba(80, 96, 112, 0.08)',
    'text-muted': '#788498',
  },
};

export const BUILT_IN_THEMES: ReadonlyArray<ThemeDefinition> = [
  DARK_THEME,
  LIGHT_THEME,
];

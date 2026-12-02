/**
 * Application identity and version metadata.
 *
 * Source of truth for the application name, version, and branding strings
 * used across the UI (titles, status bar, manifests, telemetry).
 */

export const APP_NAME = 'ARGUS' as const;

export const APP_TAGLINE = 'Mission Control' as const;

export const APP_DESCRIPTION =
  'Unified mission control and global monitoring platform.' as const;

export const APP_VERSION = '0.1.0' as const;

export const APP_VERSION_LABEL = 'Version 0.1' as const;

export const APP_BUILD_STAGE = 'foundation' as const;

/**
 * Full versioned identifier suitable for status bars and diagnostics.
 */
export const APP_FULL_VERSION = `${APP_NAME} ${APP_VERSION}` as const;
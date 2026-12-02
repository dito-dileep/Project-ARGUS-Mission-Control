/**
 * Layout constants and the names of the four layout zones.
 *
 * The numeric values live in CSS (tokens.css). This module exposes
 * semantic names so layout components do not need to know pixel values.
 */

export type LayoutZone =
  | 'topbar'
  | 'sidebar'
  | 'viewport'
  | 'statusbar';

export const LAYOUT_ZONES: ReadonlyArray<LayoutZone> = [
  'topbar',
  'sidebar',
  'viewport',
  'statusbar',
];

export interface LayoutConfig {
  readonly topbarHeight: string;
  readonly sidebarWidth: string;
  readonly statusbarHeight: string;
}

export const LAYOUT: LayoutConfig = {
  topbarHeight: 'var(--layout-topbar-height)',
  sidebarWidth: 'var(--layout-sidebar-width)',
  statusbarHeight: 'var(--layout-statusbar-height)',
};
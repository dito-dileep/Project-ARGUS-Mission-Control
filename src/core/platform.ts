/**
 * Tiny platform-detection helpers used by the shell for OS-specific
 * affordances (keyboard hint labels, modifier names). All functions
 * are safe to call during SSR — they degrade to "non-mac" defaults.
 */

export function isMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } })
    .userAgentData?.platform;
  if (platform) return platform.toLowerCase().includes('mac');
  return /mac/i.test(navigator.platform ?? '');
}

export function platformModifierLabel(): string {
  return isMac() ? '⌘' : 'Ctrl';
}
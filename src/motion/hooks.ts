/**
 * React hooks for motion — reduced-motion aware, rAF-driven.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { animateSpring } from './spring';
import type { SpringOptions } from './spring';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Animate a numeric value with spring physics; respects reduced motion. */
export function useSpringValue(
  target: number,
  options: SpringOptions = {},
): number {
  const [value, setValue] = useState(target);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (reduced) {
      setValue(target);
      return undefined;
    }
    return animateSpring(value, target, setValue, options);
  }, [target, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  return reduced ? target : value;
}

/** Fade-in mount animation state. Returns true when visible. */
export function useFadeIn(delayMs = 0, durationMs = 320): boolean {
  const [visible, setVisible] = useState(prefersReducedMotion());
  const timerRef = useRef(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setVisible(true);
      return undefined;
    }
    timerRef.current = globalThis.setTimeout(() => setVisible(true), delayMs);
    return () => globalThis.clearTimeout(timerRef.current);
  }, [delayMs, durationMs]);

  return visible;
}

/** Returns a CSS transition string using design tokens. */
export function useMotionTransition(
  properties: ReadonlyArray<string>,
  duration: 'fast' | 'base' | 'slow' | 'cinematic' = 'base',
): string {
  const reduced = prefersReducedMotion();
  return useCallback(() => {
    if (reduced) return 'none';
    const dur = `var(--motion-duration-${duration === 'cinematic' ? 'cinematic' : duration})`;
    const ease = 'var(--motion-easing-standard)';
    return properties.map((p) => `${p} ${dur} ${ease}`).join(', ');
  }, [properties, duration, reduced])();
}

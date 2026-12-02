/**
 * ARGUS Motion Tokens — shared animation constants for the mission
 * control experience. GPU-friendly (transform/opacity only), 120Hz
 * friendly, with reduced-motion support via CSS custom properties.
 */

/** Duration scale in milliseconds. */
export const MOTION_DURATION = {
  instant: 0,
  micro: 80,
  fast: 120,
  base: 200,
  moderate: 320,
  slow: 480,
  deliberate: 640,
  cinematic: 1200,
  boot: 1400,
} as const;

/** Standard easing curves (physics-inspired). */
export const MOTION_EASING = {
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  emphasized: 'cubic-bezier(0.3, 0, 0, 1)',
  decelerate: 'cubic-bezier(0, 0, 0, 1)',
  accelerate: 'cubic-bezier(0.3, 0, 1, 1)',
  spring: 'cubic-bezier(0.34, 1.28, 0.64, 1)',
  springSoft: 'cubic-bezier(0.22, 1, 0.36, 1)',
  enter: 'cubic-bezier(0, 0, 0.2, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

/** Spring physics parameters for JS-driven animations. */
export const SPRING_CONFIG = {
  gentle: { stiffness: 120, damping: 14, mass: 1 },
  default: { stiffness: 180, damping: 18, mass: 1 },
  snappy: { stiffness: 260, damping: 22, mass: 0.9 },
  stiff: { stiffness: 400, damping: 30, mass: 0.8 },
} as const;

export type SpringConfig = typeof SPRING_CONFIG[keyof typeof SPRING_CONFIG];

/** CSS custom property names written to :root via tokens.css. */
export const MOTION_CSS_VARS = {
  durationMicro: '--motion-duration-micro',
  durationFast: '--motion-duration-fast',
  durationBase: '--motion-duration-base',
  durationModerate: '--motion-duration-moderate',
  durationSlow: '--motion-duration-slow',
  durationDeliberate: '--motion-duration-deliberate',
  durationCinematic: '--motion-duration-cinematic',
  durationBoot: '--motion-duration-boot',
  easingStandard: '--motion-easing-standard',
  easingEmphasized: '--motion-easing-emphasized',
  easingSpring: '--motion-easing-spring',
  easingEnter: '--motion-easing-enter',
  easingExit: '--motion-easing-exit',
} as const;

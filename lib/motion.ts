import type { Transition, Variants } from "motion/react";

/*
 * One animation vocabulary for the whole app. Components import these instead
 * of inventing their own timings, so hover, press, entrance, list and expand
 * motion all feel the same. <MotionConfig reducedMotion="user"> (ThemeProvider)
 * turns movement off for people who ask their system for less motion.
 */

/** Fast and firm: hover lifts, presses, toggles, layout shifts. */
export const SPRING: Transition = { type: "spring", stiffness: 420, damping: 34, mass: 0.8 };
/** Softer: things entering the screen, panels, height changes. */
export const SPRING_SOFT: Transition = { type: "spring", stiffness: 260, damping: 30 };
/** Plain fade for content swaps (tabs, chart ranges). */
export const FADE: Transition = { duration: 0.16, ease: [0.22, 1, 0.36, 1] };

/** Entrance for a single block: fade + small rise. Use with initial="hidden" animate="show". */
export const FADE_UP: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: SPRING_SOFT },
};

/** Parent that reveals its FADE_UP children one after another (keep lists short). */
export const STAGGER: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04, delayChildren: 0.02 } },
};

/** Rows added to / removed from a list (pair with layout + AnimatePresence). */
export const LIST_ITEM = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0, transition: SPRING },
  exit: { opacity: 0, height: 0, transition: { duration: 0.14 } },
} as const;

/** Expand / collapse to auto height (wrap content in overflow-hidden). */
export const EXPAND = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1, transition: SPRING_SOFT },
  exit: { height: 0, opacity: 0, transition: { duration: 0.16 } },
} as const;

/** Swap between views (tab panels, ranges): quick cross-fade, tiny shift. */
export const SWAP = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0, transition: FADE },
  exit: { opacity: 0, y: -4, transition: FADE },
} as const;

/** Clickable cards: lift a little on hover, settle on press. */
export const HOVER_LIFT = { whileHover: { y: -2 }, whileTap: { scale: 0.99 }, transition: SPRING } as const;
/** Buttons and chips without a lift. */
export const PRESS = { whileTap: { scale: 0.97 }, transition: SPRING } as const;

/** Data filling in (progress bars, chart bars, rings): one smooth curve everywhere. */
export const GROW: Transition = { duration: 0.6, ease: [0.22, 1, 0.36, 1] };

/** Small, capped stagger for item i in a short list (never more than ~0.25s total). */
export const stagger = (i: number, step = 0.035): Transition => ({ ...SPRING_SOFT, delay: Math.min(i * step, 0.25) });

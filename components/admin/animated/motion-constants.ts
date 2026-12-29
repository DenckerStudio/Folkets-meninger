import type { Transition } from 'motion/react';

/** Korte, rolige overganger for fm-admin (ca. 150–220 ms). */
export const ADMIN_MOTION_TRANSITION: Transition = {
  type: 'tween',
  duration: 0.2,
  ease: [0.25, 0.1, 0.25, 1],
};

export const ADMIN_TAB_SPRING: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  bounce: 0,
};

/** Liste-/gruppe-innfading: lav stagger. */
export const ADMIN_LIST_STAGGER_SECONDS = 0.04;
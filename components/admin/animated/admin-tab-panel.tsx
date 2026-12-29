'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ADMIN_MOTION_TRANSITION } from '@/components/admin/animated/motion-constants';

type AdminTabPanelProps = {
  panelKey: string;
  children: ReactNode;
  className?: string;
};

/** Kort innfading ved faneskifte – starter delvis synlig, ender på opacity 1. */
export function AdminTabPanel({ panelKey, children, className }: AdminTabPanelProps) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      key={panelKey}
      className={className}
      initial={reducedMotion ? false : { opacity: 0.78, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={ADMIN_MOTION_TRANSITION}
    >
      {children}
    </motion.div>
  );
}
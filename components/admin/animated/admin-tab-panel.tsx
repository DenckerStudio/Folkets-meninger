'use client';

import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { ADMIN_MOTION_TRANSITION } from '@/components/admin/animated/motion-constants';

type AdminTabPanelProps = {
  panelKey: string;
  children: ReactNode;
  className?: string;
};

/** Kort innfading ved faneskifte – innhold forblir synlig (opacity 1). */
export function AdminTabPanel({ panelKey, children, className }: AdminTabPanelProps) {
  return (
    <motion.div
      key={panelKey}
      className={className}
      initial={{ opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={ADMIN_MOTION_TRANSITION}
    >
      {children}
    </motion.div>
  );
}
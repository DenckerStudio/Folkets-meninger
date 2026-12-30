'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { ADMIN_MOTION_TRANSITION } from '@/components/motion/21st/admin/motion-constants';

type AdminMotionProviderProps = {
  children: ReactNode;
};

/**
 * Felles motion-innstillinger for fm-admin.
 * @see INDEX.md i 21st-komponentarkivet — MotionConfig reducedMotion="user"
 */
export function AdminMotionProvider({ children }: AdminMotionProviderProps) {
  return (
    <MotionConfig reducedMotion="user" transition={ADMIN_MOTION_TRANSITION}>
      {children}
    </MotionConfig>
  );
}
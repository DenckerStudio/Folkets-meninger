'use client';

import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { MOTION_DURATION, MOTION_EASE } from '@/lib/motion/tokens';

/**
 * Shared motion defaults for 21st-derived public UI.
 * @see https://21st.dev — see components/motion/web/licenses/
 */
export function WebMotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: MOTION_DURATION * 0.5, ease: MOTION_EASE }}>
      {children}
    </MotionConfig>
  );
}
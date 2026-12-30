'use client';

import type { ReactNode } from 'react';
import { WebInView } from '@/components/motion/21st/public/in-view';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { MOTION_DURATION, MOTION_EASE, SECTION_Y } from '@/lib/motion/tokens';
import { cn } from '@/lib/utils';

type WebSectionRevealProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Calm section entrance for public pages (21st In View).
 * @see https://21st.dev/@ibelick/components/in-view
 * @license MIT — licenses/in-view-LICENSE
 */
export function WebSectionReveal({ children, className }: WebSectionRevealProps) {
  const reducedMotion = usePrefersReducedMotion();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <WebInView
      className={cn(className)}
      once
      viewOptions={{ once: true, margin: '-6% 0px' }}
      variants={{
        hidden: { opacity: 1, y: SECTION_Y },
        visible: { opacity: 1, y: 0 },
      }}
      transition={{ duration: MOTION_DURATION * 0.5, ease: MOTION_EASE }}
    >
      {children}
    </WebInView>
  );
}
'use client';

/**
 * In View (21st.dev / ibelick)
 * https://21st.dev/@ibelick/components/in-view
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-section-reveal
 */
import { type ReactNode, type Ref } from 'react';
import { motion, type Transition } from 'motion/react';
import { useRevealInView } from '@/hooks/use-reveal-in-view';
import { ADMIN_MOTION_TRANSITION } from '@/components/motion/21st/admin/motion-constants';
import { cn } from '@/lib/utils';

export type AdminInViewProps = {
  children: ReactNode;
  className?: string;
  once?: boolean;
  /** ms før innhold vises uten animasjon hvis IntersectionObserver ikke trigges. */
  fallbackMs?: number;
  as?: 'div' | 'section' | 'article';
  id?: string;
  'aria-labelledby'?: string;
  'data-testid'?: string;
};

export function AdminInView({
  children,
  className,
  once = true,
  fallbackMs = 350,
  as = 'div',
  id,
  'aria-labelledby': ariaLabelledby,
  'data-testid': dataTestId,
}: AdminInViewProps) {
  const MotionComponent = motion[as];
  const { ref, revealed, reducedMotion, hydrated } = useRevealInView({
    once,
    amount: 0.08,
    fallbackMs,
  });

  const transition: Transition = reducedMotion ? { duration: 0 } : ADMIN_MOTION_TRANSITION;
  const showMount = hydrated && !reducedMotion;
  const y = reducedMotion ? 0 : revealed ? 0 : 8;
  const opacity = reducedMotion ? 1 : revealed ? 1 : 0.82;

  return (
    <MotionComponent
      ref={ref as Ref<HTMLDivElement & HTMLElement>}
      id={id}
      aria-labelledby={ariaLabelledby}
      data-testid={dataTestId}
      className={cn(className)}
      initial={showMount ? { opacity: 0.76, y: 10 } : false}
      animate={{ opacity, y }}
      transition={transition}
    >
      {children}
    </MotionComponent>
  );
}
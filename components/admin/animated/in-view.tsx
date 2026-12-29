'use client';

/**
 * In View (21st.dev / ibelick)
 * https://21st.dev/@ibelick/components/in-view
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-section-reveal
 */
import { type ReactNode, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  type Transition,
  type UseInViewOptions,
  type Variant,
} from 'motion/react';
import { ADMIN_MOTION_TRANSITION } from '@/components/admin/animated/motion-constants';
import { cn } from '@/lib/utils';

export type AdminInViewProps = {
  children: ReactNode;
  className?: string;
  once?: boolean;
  viewOptions?: UseInViewOptions;
  as?: 'div' | 'section' | 'article';
  id?: string;
  'aria-labelledby'?: string;
  'data-testid'?: string;
};

const defaultVariants = {
  hidden: { opacity: 0, y: 6 } satisfies Variant,
  visible: { opacity: 1, y: 0 } satisfies Variant,
};

export function AdminInView({
  children,
  className,
  once = true,
  viewOptions,
  as = 'div',
  id,
  'aria-labelledby': ariaLabelledby,
  'data-testid': dataTestId,
}: AdminInViewProps) {
  const ref = useRef(null);
  const isInView = useInView(ref, viewOptions);
  const reducedMotion = useReducedMotion();
  const [isViewed, setIsViewed] = useState(false);

  const MotionComponent = motion[as];
  const show = reducedMotion || isInView || isViewed;
  const transition: Transition = reducedMotion ? { duration: 0 } : ADMIN_MOTION_TRANSITION;

  return (
    <MotionComponent
      ref={ref}
      id={id}
      aria-labelledby={ariaLabelledby}
      data-testid={dataTestId}
      className={cn(className)}
      initial={reducedMotion ? false : 'hidden'}
      onAnimationComplete={() => {
        if (once) setIsViewed(true);
      }}
      animate={show ? 'visible' : 'hidden'}
      variants={defaultVariants}
      transition={transition}
    >
      {children}
    </MotionComponent>
  );
}
'use client';

/**
 * In View — 21st.dev (@ibelick/in-view)
 * @see https://21st.dev/@ibelick/components/in-view
 * @license MIT — motion-primitives (see section-reveal/LICENSE in 21st archive)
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

export type ResearchInViewProps = {
  children: ReactNode;
  variants?: {
    hidden: Variant;
    visible: Variant;
  };
  transition?: Transition;
  viewOptions?: UseInViewOptions;
  as?: React.ElementType;
  once?: boolean;
  className?: string;
};

const defaultVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0 },
};

export function ResearchInView({
  children,
  variants = defaultVariants,
  transition = { duration: 0.22, ease: [0.23, 1, 0.32, 1] },
  viewOptions,
  as = 'div',
  once = true,
  className,
}: ResearchInViewProps) {
  const ref = useRef(null);
  const reducedMotion = useReducedMotion();
  const isInView = useInView(ref, viewOptions);
  const [isViewed, setIsViewed] = useState(false);

  const MotionComponent = motion[as as keyof typeof motion] as typeof motion.div;
  const show = reducedMotion || isInView || (once && isViewed);

  return (
    <MotionComponent
      ref={ref}
      className={className}
      initial="hidden"
      onAnimationComplete={() => {
        if (once) setIsViewed(true);
      }}
      animate={show ? 'visible' : 'hidden'}
      variants={variants}
      transition={reducedMotion ? { duration: 0 } : transition}
    >
      {children}
    </MotionComponent>
  );
}
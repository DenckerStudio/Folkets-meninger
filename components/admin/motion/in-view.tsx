'use client';

/**
 * In View — 21st.dev (@ibelick/in-view)
 * @see https://21st.dev/@ibelick/components/in-view
 * @license MIT — motion-primitives (see list-reveal/LICENSE in 21st archive)
 */
import { type ReactNode, useRef } from 'react';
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

/** Opacity stays 1 for SSR and before intersection — only a short vertical settle when allowed. */
const defaultVariants = {
  hidden: { opacity: 1, y: 6 },
  visible: { opacity: 1, y: 0 },
};

export function ResearchInView({
  children,
  variants = defaultVariants,
  transition = { duration: 0.18, ease: [0.23, 1, 0.32, 1] },
  viewOptions,
  as = 'div',
  once = true,
  className,
}: ResearchInViewProps) {
  const ref = useRef(null);
  const reducedMotion = useReducedMotion();
  const isInView = useInView(ref, { once, ...viewOptions });

  const MotionComponent = motion[as as keyof typeof motion] as typeof motion.div;
  const settled = reducedMotion || isInView;

  return (
    <MotionComponent
      ref={ref}
      className={className}
      initial="hidden"
      animate={settled ? 'visible' : 'hidden'}
      variants={variants}
      transition={reducedMotion ? { duration: 0 } : transition}
      style={{ opacity: 1 }}
    >
      {children}
    </MotionComponent>
  );
}
'use client';

/**
 * Adapted from 21st.dev In View (motion-primitives / ibelick).
 * @see https://21st.dev/@ibelick/components/in-view
 * @license MIT — licenses/in-view-LICENSE
 */

import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  motion,
  useAnimation,
  useInView,
  type Transition,
  type UseInViewOptions,
  type Variant,
} from 'motion/react';

export type InViewProps = {
  children: ReactNode;
  className?: string;
  variants?: {
    hidden: Variant;
    visible: Variant;
  };
  transition?: Transition;
  viewOptions?: UseInViewOptions;
  as?: React.ElementType;
  once?: boolean;
};

/** SSR and first paint: fully visible, no wait for intersection or animation. */
const AT_REST = { opacity: 1, y: 0 } as const;

function withFullOpacity(variant: Variant): Variant {
  return { ...variant, opacity: 1 };
}

export function WebInView({
  children,
  className,
  variants,
  transition,
  viewOptions,
  as = 'div',
}: InViewProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(ref, viewOptions);
  const controls = useAnimation();
  const hasBeenOutOfView = useRef(false);
  const [revealed, setRevealed] = useState(false);

  const hidden = withFullOpacity(variants?.hidden ?? {});
  const visible = withFullOpacity(variants?.visible ?? { y: 0 });
  const hiddenOffset = hidden as { y?: number };
  const offsetY = typeof hiddenOffset.y === 'number' ? hiddenOffset.y : 0;

  useEffect(() => {
    void controls.set(AT_REST);
  }, [controls]);

  useEffect(() => {
    if (!isInView) {
      hasBeenOutOfView.current = true;
      return;
    }
    if (!hasBeenOutOfView.current || revealed || offsetY === 0) {
      return;
    }

    setRevealed(true);
    void (async () => {
      await controls.set({ opacity: 1, y: offsetY });
      await controls.start({ ...visible, transition });
    })();
  }, [isInView, revealed, offsetY, controls, visible, transition]);

  const MotionComponent = motion[as as keyof typeof motion] as typeof motion.div;

  return (
    <MotionComponent ref={ref} className={className} initial={AT_REST} animate={controls}>
      {children}
    </MotionComponent>
  );
}
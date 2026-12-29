'use client';

/**
 * Animated Group (21st.dev / ibelick)
 * https://21st.dev/@ibelick/components/animated-group
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-list-reveal
 */
import React, { type ReactNode } from 'react';
import {
  motion,
  useReducedMotion,
  type Variants,
} from 'motion/react';
import {
  ADMIN_LIST_STAGGER_SECONDS,
  ADMIN_MOTION_TRANSITION,
} from '@/components/admin/animated/motion-constants';
import { cn } from '@/lib/utils';

export type AdminAnimatedGroupPreset = 'fade' | 'slide';

export type AdminAnimatedGroupProps = {
  children: ReactNode;
  className?: string;
  preset?: AdminAnimatedGroupPreset;
  /** Liste-layout: ul med li-barn. */
  list?: boolean;
  maxAnimatedItems?: number;
  'aria-busy'?: boolean;
  'data-testid'?: string;
};

/** Reveal bruker aldri opacity 0 — innhold skal være lesbart under/uten animasjon (inkl. mobil/SSR). */
const itemVariants: Record<AdminAnimatedGroupPreset, Variants> = {
  fade: {
    hidden: { opacity: 1 },
    visible: { opacity: 1 },
  },
  slide: {
    hidden: { opacity: 1, y: 8 },
    visible: { opacity: 1, y: 0, transition: ADMIN_MOTION_TRANSITION },
  },
};

function renderItems(
  children: ReactNode,
  preset: AdminAnimatedGroupPreset,
  reducedMotion: boolean,
  maxAnimatedItems: number,
  asList: boolean,
) {
  const variants = itemVariants[preset];
  const childArray = React.Children.toArray(children);

  return childArray.map((child, index) => {
    const animate = !reducedMotion && index < maxAnimatedItems;
    const MotionItem = asList ? motion.li : motion.div;
    return (
      <MotionItem
        key={index}
        variants={animate ? variants : undefined}
        initial={animate ? 'hidden' : false}
        animate={animate ? 'visible' : undefined}
      >
        {child}
      </MotionItem>
    );
  });
}

export function AdminAnimatedGroup({
  children,
  className,
  preset = 'fade',
  list = false,
  maxAnimatedItems = 12,
  'aria-busy': ariaBusy,
  'data-testid': dataTestId,
}: AdminAnimatedGroupProps) {
  const reducedMotion = useReducedMotion() === true;
  const stagger = reducedMotion ? 0 : ADMIN_LIST_STAGGER_SECONDS;

  const containerVariants: Variants = {
    visible: {
      transition: { staggerChildren: stagger },
    },
  };

  if (list) {
    return (
      <motion.ul
        className={cn(className)}
        initial={reducedMotion ? false : 'visible'}
        animate="visible"
        variants={containerVariants}
        aria-busy={ariaBusy}
        data-testid={dataTestId}
      >
        {renderItems(children, preset, reducedMotion, maxAnimatedItems, true)}
      </motion.ul>
    );
  }

  return (
    <motion.div
      className={cn(className)}
      initial={reducedMotion ? false : 'visible'}
      animate="visible"
      variants={containerVariants}
      aria-busy={ariaBusy}
      data-testid={dataTestId}
    >
      {renderItems(children, preset, reducedMotion, maxAnimatedItems, false)}
    </motion.div>
  );
}
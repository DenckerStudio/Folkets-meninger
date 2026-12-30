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
} from '@/components/motion/21st/admin/motion-constants';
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

const itemVariants: Record<AdminAnimatedGroupPreset, Variants> = {
  fade: {
    hidden: { opacity: 0.72, y: 6 },
    visible: { opacity: 1, y: 0, transition: ADMIN_MOTION_TRANSITION },
  },
  slide: {
    hidden: { opacity: 0.82, y: 10 },
    visible: { opacity: 1, y: 0, transition: ADMIN_MOTION_TRANSITION },
  },
};

function motionChildKey(child: React.ReactNode, index: number): string {
  if (React.isValidElement(child) && child.key != null && child.key !== '') {
    return String(child.key);
  }
  return `admin-animated-item-${index}`;
}

function renderStaticItems(
  children: ReactNode,
  asList: boolean,
  className?: string,
  ariaBusy?: boolean,
  dataTestId?: string,
) {
  const childArray = React.Children.toArray(children);
  if (asList) {
    return (
      <ul
        className={cn(className)}
        aria-busy={ariaBusy}
        data-testid={dataTestId}
        data-admin-animated-group=""
      >
        {childArray.map((child, index) => (
          <li key={motionChildKey(child, index)} className="admin-animated-group__item">
            {child}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className={cn(className)} aria-busy={ariaBusy} data-testid={dataTestId}>
      {childArray.map((child, index) => (
        <React.Fragment key={motionChildKey(child, index)}>{child}</React.Fragment>
      ))}
    </div>
  );
}

function renderMotionItems(
  children: ReactNode,
  preset: AdminAnimatedGroupPreset,
  maxAnimatedItems: number,
  asList: boolean,
) {
  const variants = itemVariants[preset];
  const childArray = React.Children.toArray(children);

  return childArray.map((child, index) => {
    const animate = index < maxAnimatedItems;
    const MotionItem = asList ? motion.li : motion.div;
    const key = motionChildKey(child, index);
    return (
      <MotionItem
        key={key}
        className={asList ? 'admin-animated-group__item' : undefined}
        variants={animate ? variants : undefined}
        initial={animate ? 'hidden' : false}
        animate="visible"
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
  const skipMotion = reducedMotion;

  if (skipMotion) {
    return renderStaticItems(children, list, className, ariaBusy, dataTestId);
  }

  const stagger = ADMIN_LIST_STAGGER_SECONDS;
  const containerVariants: Variants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: stagger },
    },
  };

  if (list) {
    return (
      <motion.ul
        className={cn(className)}
        initial="hidden"
        animate="visible"
        variants={containerVariants}
        aria-busy={ariaBusy}
        data-testid={dataTestId}
        data-admin-animated-group=""
      >
        {renderMotionItems(children, preset, maxAnimatedItems, true)}
      </motion.ul>
    );
  }

  return (
    <motion.div
      className={cn(className)}
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      aria-busy={ariaBusy}
      data-testid={dataTestId}
    >
      {renderMotionItems(children, preset, maxAnimatedItems, false)}
    </motion.div>
  );
}
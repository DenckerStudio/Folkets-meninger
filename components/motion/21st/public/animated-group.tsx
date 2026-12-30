'use client';

/**
 * Adapted from 21st.dev Animated Group (motion-primitives / ibelick).
 * @see https://21st.dev/@ibelick/components/animated-group
 * @license MIT — licenses/animated-group-LICENSE
 *
 * Mount animation uses transform only — opacity stays 1 for SSR and reduced-motion safety.
 */

import React, { type ReactNode } from 'react';
import { motion, type Variants } from 'motion/react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { MOTION_DURATION, MOTION_EASE } from '@/lib/motion/tokens';

export type PresetType =
  | 'fade'
  | 'slide'
  | 'scale'
  | 'blur'
  | 'blur-slide'
  | 'zoom'
  | 'flip'
  | 'bounce'
  | 'rotate'
  | 'swing';

export type AnimatedGroupProps = {
  children: ReactNode;
  className?: string;
  variants?: {
    container?: Variants;
    item?: Variants;
  };
  preset?: PresetType;
  as?: 'div' | 'ul';
  asChild?: 'div' | 'li';
};

const calmTransition = { duration: MOTION_DURATION * 0.45, ease: MOTION_EASE };

const defaultContainerVariants: Variants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.045, delayChildren: 0.02 },
  },
};

const presetVariants: Record<PresetType, Variants> = {
  fade: {
    hidden: { opacity: 1, y: 6 },
    visible: { opacity: 1, y: 0, transition: calmTransition },
  },
  slide: {
    hidden: { opacity: 1, y: 8 },
    visible: { opacity: 1, y: 0, transition: calmTransition },
  },
  scale: {
    hidden: { opacity: 1, scale: 0.98 },
    visible: { opacity: 1, scale: 1, transition: calmTransition },
  },
  blur: {
    hidden: { opacity: 1, filter: 'blur(3px)' },
    visible: { opacity: 1, filter: 'blur(0px)', transition: calmTransition },
  },
  'blur-slide': {
    hidden: { opacity: 1, filter: 'blur(3px)', y: 6 },
    visible: { opacity: 1, filter: 'blur(0px)', y: 0, transition: calmTransition },
  },
  zoom: {
    hidden: { opacity: 1, scale: 0.98 },
    visible: { opacity: 1, scale: 1, transition: calmTransition },
  },
  flip: {
    hidden: { opacity: 1 },
    visible: { opacity: 1, transition: calmTransition },
  },
  bounce: {
    hidden: { opacity: 1, y: 6 },
    visible: { opacity: 1, y: 0, transition: calmTransition },
  },
  rotate: {
    hidden: { opacity: 1 },
    visible: { opacity: 1, transition: calmTransition },
  },
  swing: {
    hidden: { opacity: 1 },
    visible: { opacity: 1, transition: calmTransition },
  },
};

const addDefaultVariants = (variants: Variants): Variants => ({
  hidden: { opacity: 1, ...variants.hidden },
  visible: {
    opacity: 1,
    ...variants.visible,
    transition: calmTransition,
  },
});

export function WebAnimatedGroup({
  children,
  className,
  variants,
  preset = 'slide',
  as = 'div',
  asChild = 'div',
}: AnimatedGroupProps) {
  const reducedMotion = usePrefersReducedMotion();
  if (reducedMotion) {
    return React.createElement(as, { className }, children);
  }

  const itemVariants = variants?.item ?? addDefaultVariants(presetVariants[preset] ?? {});
  const containerVariants = variants?.container ?? defaultContainerVariants;

  const MotionContainer = as === 'ul' ? motion.ul : motion.div;
  const MotionChild = asChild === 'li' ? motion.li : motion.div;

  return (
    <MotionContainer
      className={className}
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      {React.Children.map(children, (child, index) => (
        <MotionChild key={index} variants={itemVariants}>
          {child}
        </MotionChild>
      ))}
    </MotionContainer>
  );
}
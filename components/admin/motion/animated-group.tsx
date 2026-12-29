'use client';

/**
 * Animated Group — 21st.dev (@ibelick/animated-group)
 * @see https://21st.dev/@ibelick/components/animated-group
 * @license MIT — motion-primitives (see list-reveal/LICENSE in 21st archive)
 */
import React, { type ReactNode } from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';

export type ResearchAnimatedGroupPreset =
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

export type ResearchAnimatedGroupProps = {
  children: ReactNode;
  className?: string;
  variants?: {
    container?: Variants;
    item?: Variants;
  };
  preset?: ResearchAnimatedGroupPreset;
  as?: React.ElementType;
  asChild?: React.ElementType;
};

const defaultContainerVariants: Variants = {
  visible: {
    transition: {
      staggerChildren: 0.06,
    },
  },
};

/** Content stays visible (opacity 1) — motion is positional only unless a preset adds filter/scale. */
const defaultItemVariants: Variants = {
  hidden: { opacity: 1, y: 4 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.18, ease: [0.23, 1, 0.32, 1] },
  },
};

const presetVariants: Record<ResearchAnimatedGroupPreset, Variants> = {
  fade: {},
  slide: {
    hidden: { y: 8, opacity: 1 },
    visible: { y: 0, opacity: 1, transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] } },
  },
  scale: {
    hidden: { scale: 0.98, opacity: 1 },
    visible: { scale: 1, opacity: 1, transition: { duration: 0.2 } },
  },
  blur: {
    hidden: { filter: 'blur(4px)', opacity: 1 },
    visible: { filter: 'blur(0px)', opacity: 1, transition: { duration: 0.2 } },
  },
  'blur-slide': {
    hidden: { filter: 'blur(4px)', y: 8, opacity: 1 },
    visible: {
      filter: 'blur(0px)',
      y: 0,
      opacity: 1,
      transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] },
    },
  },
  zoom: {
    hidden: { scale: 0.92, opacity: 1 },
    visible: {
      scale: 1,
      opacity: 1,
      transition: { type: 'spring', stiffness: 320, damping: 28 },
    },
  },
  flip: {
    hidden: { rotateX: -12, opacity: 1 },
    visible: {
      rotateX: 0,
      opacity: 1,
      transition: { duration: 0.22 },
    },
  },
  bounce: {
    hidden: { y: -8, opacity: 1 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { type: 'spring', stiffness: 400, damping: 22 },
    },
  },
  rotate: {
    hidden: { rotate: -6, opacity: 1 },
    visible: { rotate: 0, opacity: 1, transition: { duration: 0.2 } },
  },
  swing: {
    hidden: { rotate: -4, opacity: 1 },
    visible: {
      rotate: 0,
      opacity: 1,
      transition: { type: 'spring', stiffness: 300, damping: 20 },
    },
  },
};

const addDefaultVariants = (variants: Variants) => ({
  hidden: { ...defaultItemVariants.hidden, ...variants.hidden },
  visible: { ...defaultItemVariants.visible, ...variants.visible },
});

export function ResearchAnimatedGroup({
  children,
  className,
  variants,
  preset = 'fade',
  as = 'div',
  asChild = 'div',
}: ResearchAnimatedGroupProps) {
  const reducedMotion = useReducedMotion();

  const selectedVariants = {
    item: addDefaultVariants(preset ? presetVariants[preset] : {}),
    container: variants?.container ?? defaultContainerVariants,
  };
  const containerVariants = selectedVariants.container;
  const itemVariants = variants?.item || selectedVariants.item;

  if (reducedMotion) {
    const Static = as;
    const StaticChild = asChild;
    return (
      <Static className={className}>
        {React.Children.map(children, (child, index) => (
          <StaticChild key={index}>{child}</StaticChild>
        ))}
      </Static>
    );
  }

  const MotionComponent = motion[as as keyof typeof motion] as typeof motion.div;
  const MotionChild = motion[asChild as keyof typeof motion] as typeof motion.div;

  return (
    <MotionComponent
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className={className}
    >
      {React.Children.map(children, (child, index) => (
        <MotionChild key={index} variants={itemVariants}>
          {child}
        </MotionChild>
      ))}
    </MotionComponent>
  );
}
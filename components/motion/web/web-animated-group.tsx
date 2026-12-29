'use client';

/**
 * Adapted from 21st.dev Animated Group (motion-primitives / ibelick).
 * @see https://21st.dev/@ibelick/components/animated-group
 * @license MIT — licenses/animated-group-LICENSE
 *
 * Stagger presets are omitted here: children render at full opacity on SSR and first paint.
 */

import { ReactNode } from 'react';
import React from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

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
    container?: unknown;
    item?: unknown;
  };
  preset?: PresetType;
  as?: 'div' | 'ul';
  asChild?: 'div' | 'li';
};

export function WebAnimatedGroup({
  children,
  className,
  as = 'div',
}: AnimatedGroupProps) {
  const reducedMotion = usePrefersReducedMotion();
  if (reducedMotion) {
    return React.createElement(as, { className }, children);
  }

  return React.createElement(as, { className }, children);
}
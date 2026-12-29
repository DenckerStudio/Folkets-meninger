'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';

type Props = {
  children: ReactNode;
};

/** Felles motion-innstillinger for Research (respekterer prefers-reduced-motion). */
export function ResearchMotionConfig({ children }: Props) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
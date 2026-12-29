'use client';

/**
 * Magic Card — 21st.dev (@dillionverma/magic-card)
 * @see https://21st.dev/@dillionverma/components/magic-card
 * @license MIT — Magic UI (see cards/LICENSE in 21st archive)
 */
import React, { useCallback, useEffect, useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  type HTMLMotionProps,
  type MotionStyle,
} from 'motion/react';
import { cn } from '@/lib/utils';

interface ResearchMagicCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children?: React.ReactNode;
  className?: string;
  gradientSize?: number;
  gradientFrom?: string;
  gradientTo?: string;
  gradientColor?: string;
  gradientOpacity?: number;
}

type ResetReason = 'enter' | 'leave' | 'global' | 'init';

/** Theme tokens are full colors (oklch/hex), not HSL components — use color-mix for alpha. */
const DEFAULT_GRADIENT_COLOR = 'color-mix(in oklab, var(--brand) 8%, transparent)';
const DEFAULT_GRADIENT_FROM = 'color-mix(in oklab, var(--brand) 35%, transparent)';
const DEFAULT_GRADIENT_TO = 'color-mix(in oklab, var(--brand) 5%, transparent)';

export function ResearchMagicCard({
  children,
  className,
  gradientSize = 160,
  gradientColor = DEFAULT_GRADIENT_COLOR,
  gradientOpacity = 0.45,
  gradientFrom = DEFAULT_GRADIENT_FROM,
  gradientTo = DEFAULT_GRADIENT_TO,
  style,
  onPointerMove,
  onPointerEnter,
  onPointerLeave,
  ...rest
}: ResearchMagicCardProps) {
  const prefersReducedMotion = useReducedMotion();

  const mouseX = useMotionValue(-gradientSize);
  const mouseY = useMotionValue(-gradientSize);

  const borderBackground = useMotionTemplate`
    linear-gradient(var(--background) 0 0) padding-box,
    radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px,
      ${gradientFrom},
      ${gradientTo},
      var(--border) 100%
    ) border-box
  `;

  const gradientBackground = useMotionTemplate`
    radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px,
      ${gradientColor},
      transparent 100%
    )
  `;

  const gradientSizeRef = useRef(gradientSize);
  const prefersReducedMotionRef = useRef(prefersReducedMotion);
  const detachGlobalListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    gradientSizeRef.current = gradientSize;
  }, [gradientSize]);

  useEffect(() => {
    prefersReducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  const detachGlobalListeners = useCallback(() => {
    detachGlobalListenersRef.current?.();
    detachGlobalListenersRef.current = null;
  }, []);

  const reset = useCallback(
    (reason: ResetReason = 'leave') => {
      if (reason !== 'enter') detachGlobalListeners();
      const off = -gradientSizeRef.current;
      mouseX.set(off);
      mouseY.set(off);
    },
    [detachGlobalListeners, mouseX, mouseY],
  );

  const attachGlobalListeners = useCallback(() => {
    if (detachGlobalListenersRef.current) return;
    const handleGlobalPointerOut = (e: PointerEvent) => {
      if (!e.relatedTarget) reset('global');
    };
    const handleBlur = () => reset('global');
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') reset('global');
    };
    window.addEventListener('pointerout', handleGlobalPointerOut);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    detachGlobalListenersRef.current = () => {
      window.removeEventListener('pointerout', handleGlobalPointerOut);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [reset]);

  const updatePointerPosition = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      mouseX.set(e.clientX - rect.left);
      mouseY.set(e.clientY - rect.top);
    },
    [mouseX, mouseY],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerMove?.(e);
      if (prefersReducedMotionRef.current) return;
      updatePointerPosition(e);
    },
    [onPointerMove, updatePointerPosition],
  );

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerEnter?.(e);
      if (prefersReducedMotionRef.current) return;
      updatePointerPosition(e);
      attachGlobalListeners();
    },
    [attachGlobalListeners, onPointerEnter, updatePointerPosition],
  );

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(e);
      reset('leave');
    },
    [onPointerLeave, reset],
  );

  useEffect(() => {
    reset('init');
    return detachGlobalListeners;
  }, [detachGlobalListeners, reset]);

  const gradientStyle: MotionStyle & { '--gradient-opacity'?: number } = {
    background: gradientBackground,
    '--gradient-opacity': gradientOpacity,
  };

  if (prefersReducedMotion) {
    return (
      <motion.div {...rest} className={cn('rounded-[inherit]', className)} style={style}>
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      {...rest}
      className={cn(
        'group focus-visible:ring-ring relative isolate overflow-hidden rounded-[inherit] border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset',
        className,
      )}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerEnter={handlePointerEnter}
      style={{
        ...style,
        background: borderBackground,
      }}
    >
      <div
        aria-hidden="true"
        className="bg-background absolute inset-px z-20 rounded-[inherit]"
      />
      <motion.div
        aria-hidden="true"
        suppressHydrationWarning
        className="pointer-events-none absolute inset-px z-30 rounded-[inherit] opacity-0 transition-opacity duration-200 group-hover:opacity-(--gradient-opacity) motion-reduce:opacity-0 motion-reduce:transition-none"
        style={gradientStyle}
      />
      <div className="relative z-40">{children}</div>
    </motion.div>
  );
}
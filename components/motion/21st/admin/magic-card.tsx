'use client';

/**
 * Magic Card (21st.dev / Magic UI / dillionverma) — dempet gradient for fm-admin.
 * https://21st.dev/@dillionverma/components/magic-card
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-cards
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
import { ADMIN_THEME_COLOR } from '@/components/motion/21st/admin/admin-theme-colors';
import { cn } from '@/lib/utils';

interface MagicCardBaseProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children?: React.ReactNode;
  className?: string;
  gradientSize?: number;
  gradientFrom?: string;
  gradientTo?: string;
}

interface MagicCardGradientProps extends MagicCardBaseProps {
  mode?: 'gradient';
  gradientColor?: string;
  gradientOpacity?: number;
  glowFrom?: never;
  glowTo?: never;
  glowAngle?: never;
  glowSize?: never;
  glowBlur?: never;
  glowOpacity?: never;
}

type MagicCardProps = MagicCardGradientProps;

type ResetReason = 'enter' | 'leave' | 'global' | 'init';

export function AdminMagicCard(props: MagicCardProps) {
  const {
    children,
    className,
    gradientSize = 160,
    gradientColor = ADMIN_THEME_COLOR.mutedFgMix8,
    gradientOpacity = 0.35,
    gradientFrom = ADMIN_THEME_COLOR.brandMix35,
    gradientTo = ADMIN_THEME_COLOR.mutedFgMix20,
    mode = 'gradient',
    style,
    onPointerMove,
    onPointerEnter,
    onPointerLeave,
    ...rest
  } = props;

  const prefersReducedMotion = useReducedMotion();

  const mouseX = useMotionValue(-gradientSize);
  const mouseY = useMotionValue(-gradientSize);

  const borderBackground = useMotionTemplate`
    linear-gradient(${ADMIN_THEME_COLOR.background} 0 0) padding-box,
    radial-gradient(${gradientSize}px circle at ${mouseX}px ${mouseY}px,
      ${gradientFrom},
      ${gradientTo},
      ${ADMIN_THEME_COLOR.border} 100%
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
  }, [detachGlobalListeners, prefersReducedMotion, reset]);

  const gradientStyle: MotionStyle & { '--gradient-opacity'?: number } = {
    background: gradientBackground,
    '--gradient-opacity': gradientOpacity,
  };

  return (
    <motion.div
      {...rest}
      className={cn(
        'group focus-visible:ring-ring relative isolate overflow-hidden rounded-[inherit] border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset',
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
        className="absolute inset-px z-20 rounded-[inherit] bg-card"
      />

      {mode === 'gradient' ? (
        <motion.div
          aria-hidden="true"
          suppressHydrationWarning
          className="pointer-events-none absolute inset-px z-30 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-(--gradient-opacity) motion-reduce:opacity-0 motion-reduce:transition-none"
          style={gradientStyle}
        />
      ) : null}

      <div className="relative z-40">{children}</div>
    </motion.div>
  );
}
'use client';

/**
 * Number Ticker — 21st.dev (@dillionverma/number-ticker)
 * @see https://21st.dev/@dillionverma/components/number-ticker
 * @license MIT — Magic UI (see number-ticker/LICENSE in 21st archive)
 */
import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react';
import { useInView, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { cn } from '@/lib/utils';

interface ResearchNumberTickerProps extends ComponentPropsWithoutRef<'span'> {
  value: number;
  startValue?: number;
  direction?: 'up' | 'down';
  delay?: number;
  decimalPlaces?: number;
  /** When false, shows the final value only (no counting). */
  animate?: boolean;
}

function formatNumber(value: number, decimalPlaces: number) {
  return new Intl.NumberFormat('nb-NO', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(Number(value.toFixed(decimalPlaces)));
}

export function ResearchNumberTicker({
  value,
  startValue,
  direction = 'up',
  delay = 0,
  className,
  decimalPlaces = 0,
  animate = true,
  ...props
}: ResearchNumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();
  const formatted = formatNumber(value, decimalPlaces);
  const shouldAnimate = animate && !reducedMotion;
  const from =
    startValue ??
    (direction === 'down' ? value : Math.max(0, Math.round(value - Math.max(1, value * 0.08))));
  const motionValue = useMotionValue(from);
  const springValue = useSpring(motionValue, { damping: 48, stiffness: 140 });
  const isInView = useInView(ref, { once: true, margin: '0px' });

  useEffect(() => {
    if (!shouldAnimate || !ref.current) return;
    ref.current.textContent = formatNumber(from, decimalPlaces);
  }, [shouldAnimate, from, decimalPlaces]);

  useEffect(() => {
    if (!shouldAnimate) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    if (isInView) {
      timer = setTimeout(() => {
        motionValue.set(direction === 'down' ? startValue ?? 0 : value);
      }, delay * 1000);
    }

    return () => {
      if (timer !== null) clearTimeout(timer);
    };
  }, [motionValue, isInView, delay, value, direction, startValue, shouldAnimate]);

  useEffect(() => {
    if (!shouldAnimate) return;
    return springValue.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = formatNumber(latest, decimalPlaces);
      }
    });
  }, [springValue, decimalPlaces, shouldAnimate]);

  useEffect(() => {
    if (shouldAnimate || !ref.current) return;
    ref.current.textContent = formatted;
  }, [shouldAnimate, formatted]);

  return (
    <span
      ref={ref}
      className={cn('inline-block tabular-nums tracking-tight text-foreground', className)}
      {...props}
    >
      {formatted}
    </span>
  );
}
'use client';

/**
 * Number Ticker (21st.dev / Magic UI / dillionverma)
 * https://21st.dev/@dillionverma/components/number-ticker
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-number-ticker
 */
import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react';
import { useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { cn } from '@/lib/utils';

interface AdminNumberTickerProps extends ComponentPropsWithoutRef<'span'> {
  value: number;
  /** Overstyr start for count-up (standard: kort animasjon fra ~88 % av verdien). */
  startValue?: number;
  direction?: 'up' | 'down';
  delay?: number;
  decimalPlaces?: number;
  animateOnMount?: boolean;
}

function formatNumberNb(value: number, decimalPlaces: number) {
  return Intl.NumberFormat('nb-NO', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(Number(value.toFixed(decimalPlaces)));
}

export function AdminNumberTicker({
  value,
  startValue,
  direction = 'up',
  delay = 0,
  className,
  decimalPlaces = 0,
  animateOnMount = true,
  ...props
}: AdminNumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();
  const formattedFinal = formatNumberNb(value, decimalPlaces);

  const defaultFrom =
    value === 0 ? 0 : Math.max(0, Math.round(value - Math.max(1, value * 0.12)));
  const from =
    startValue !== undefined
      ? direction === 'down'
        ? value
        : startValue
      : defaultFrom;
  const to = direction === 'down' ? (startValue ?? value) : value;
  const canAnimate = animateOnMount && !reducedMotion && from !== to;

  const motionValue = useMotionValue(to);
  const springValue = useSpring(motionValue, {
    damping: 52,
    stiffness: 140,
  });

  useEffect(() => {
    if (!canAnimate) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    motionValue.set(from);
    timer = setTimeout(() => {
      motionValue.set(to);
    }, Math.max(0, delay * 1000));

    return () => {
      if (timer !== null) clearTimeout(timer);
    };
  }, [canAnimate, motionValue, from, to, delay, value]);

  useEffect(() => {
    if (!canAnimate) return;
    return springValue.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = formatNumberNb(latest, decimalPlaces);
      }
    });
  }, [canAnimate, springValue, decimalPlaces]);

  return (
    <span
      ref={ref}
      className={cn('inline-block tabular-nums tracking-tight text-foreground', className)}
      {...props}
    >
      {formattedFinal}
    </span>
  );
}
'use client';

/**
 * Number Ticker (21st.dev / Magic UI / dillionverma)
 * https://21st.dev/@dillionverma/components/number-ticker
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-number-ticker
 */
import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react';
import { useInView, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { cn } from '@/lib/utils';

interface AdminNumberTickerProps extends ComponentPropsWithoutRef<'span'> {
  value: number;
  /** Kun ved eksplisitt satt og ulik `value`: tell opp/ned etter at elementet er synlig. */
  startValue?: number;
  direction?: 'up' | 'down';
  delay?: number;
  decimalPlaces?: number;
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
  ...props
}: AdminNumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();
  const formattedFinal = formatNumberNb(value, decimalPlaces);
  const from =
    startValue === undefined
      ? value
      : direction === 'down'
        ? value
        : startValue;
  const to = direction === 'down' ? (startValue ?? value) : value;
  const canCount = startValue !== undefined && from !== to;

  const motionValue = useMotionValue(value);
  const springValue = useSpring(motionValue, {
    damping: 60,
    stiffness: 100,
  });
  const isInView = useInView(ref, { once: true, margin: '0px' });

  useEffect(() => {
    if (!canCount || reducedMotion || !isInView) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    motionValue.set(from);
    timer = setTimeout(() => {
      motionValue.set(to);
    }, delay * 1000);

    return () => {
      if (timer !== null) clearTimeout(timer);
    };
  }, [canCount, motionValue, isInView, delay, from, to, reducedMotion]);

  useEffect(() => {
    if (!canCount || reducedMotion || !isInView) return;
    return springValue.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = formatNumberNb(latest, decimalPlaces);
      }
    });
  }, [canCount, springValue, decimalPlaces, reducedMotion, isInView]);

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
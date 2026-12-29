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
  startValue = 0,
  direction = 'up',
  delay = 0,
  className,
  decimalPlaces = 0,
  ...props
}: AdminNumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();
  const initialValue = direction === 'down' ? value : startValue;
  const motionValue = useMotionValue(initialValue);
  const springValue = useSpring(motionValue, {
    damping: 60,
    stiffness: 100,
  });
  const isInView = useInView(ref, { once: true, margin: '0px' });

  useEffect(() => {
    if (reducedMotion) {
      if (ref.current) {
        ref.current.textContent = formatNumberNb(value, decimalPlaces);
      }
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;

    if (isInView) {
      timer = setTimeout(() => {
        motionValue.set(direction === 'down' ? startValue : value);
      }, delay * 1000);
    }

    return () => {
      if (timer !== null) clearTimeout(timer);
    };
  }, [
    motionValue,
    isInView,
    delay,
    value,
    direction,
    startValue,
    decimalPlaces,
    reducedMotion,
  ]);

  useEffect(() => {
    if (reducedMotion) return;
    return springValue.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = formatNumberNb(latest, decimalPlaces);
      }
    });
  }, [springValue, decimalPlaces, reducedMotion]);

  return (
    <span
      ref={ref}
      className={cn('inline-block tabular-nums tracking-tight text-foreground', className)}
      {...props}
    >
      {formatNumberNb(reducedMotion ? value : initialValue, decimalPlaces)}
    </span>
  );
}
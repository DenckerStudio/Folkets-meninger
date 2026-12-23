'use client';

import type { CSSProperties, ElementType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type TextGradientProps = {
  children: ReactNode;
  as?: ElementType;
  /** Fixed hex stops (light-first marketing blocks). Omit when `palette` is `brand`. */
  colors?: string[];
  /** Semantic brand gradient from CSS variables — readable in light and dark. */
  palette?: 'brand' | 'custom';
  duration?: number;
  className?: string;
};

/**
 * Text Gradient (21st.dev / Cnippet).
 * Animated flowing gradient clipped to text.
 */
export function TextGradient({
  children,
  as: Tag = 'span',
  colors = ['#ba0c2f', '#00205b', '#ba0c2f', '#001433'],
  palette = 'custom',
  duration = 6,
  className,
}: TextGradientProps) {
  const useBrandPalette = palette === 'brand';
  const gradient = useBrandPalette ? undefined : `linear-gradient(90deg, ${colors.join(', ')})`;

  return (
    <Tag
      className={cn(
        'fs-text-gradient inline-block bg-clip-text text-transparent',
        useBrandPalette && 'fs-text-gradient--brand',
        className,
      )}
      style={
        {
          ...(gradient ? { backgroundImage: gradient } : null),
          backgroundSize: '200% auto',
          animationDuration: `${duration}s`,
        } as CSSProperties
      }
    >
      {children}
    </Tag>
  );
}

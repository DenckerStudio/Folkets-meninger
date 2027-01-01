'use client';

import { useId } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

export type AnimatedTab = {
  id: string;
  label: string;
};

type AnimatedTabsProps = {
  tabs: readonly AnimatedTab[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
  idPrefix?: string;
  layoutId?: string;
  className?: string;
  tabClassName?: string;
  appearance?: 'pill' | 'underline';
};

/**
 * Animated Tabs (21st.dev / kuratlielia, tilpasset tema).
 * Trykkflater er minst 44px, og indikatoren glir mellom fanene.
 */
export function AnimatedTabs({
  tabs,
  activeId,
  onSelect,
  ariaLabel,
  idPrefix = 'tab',
  layoutId,
  className,
  tabClassName,
  appearance = 'pill',
}: AnimatedTabsProps) {
  const generatedId = useId();
  const reducedMotion = usePrefersReducedMotion();
  const underline = appearance === 'underline';
  const indicatorId = layoutId ?? `animated-tabs-${generatedId}`;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        underline ? 'flex gap-4 border-b border-border' : 'flex gap-1 rounded-2xl border border-border bg-muted/40 p-1',
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${idPrefix}-${tab.id}`}
            aria-selected={active}
            onClick={() => onSelect(tab.id)}
            className={cn(
              'relative inline-flex min-h-11 items-center justify-center whitespace-nowrap text-sm font-medium motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              underline ? 'shrink-0 px-1' : 'flex-1 rounded-xl px-3',
              active ? (underline ? 'text-brand' : 'text-foreground') : 'text-muted-foreground hover:text-foreground',
              tabClassName,
            )}
          >
            {active ? (
              <motion.span
                layoutId={reducedMotion ? undefined : indicatorId}
                className={underline ? "absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-brand" : "absolute inset-0 rounded-xl bg-card shadow-sm"}
                transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
                aria-hidden
              />
            ) : null}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { LandingHeadingRule } from '@/components/icons/civic';
import { TextGradient } from '@/components/ui/text-gradient';

export type TimelineStatus = 'completed' | 'current' | 'upcoming';

export type TimelineItem = {
  id?: string;
  title: string;
  description: string;
  date: string;
  category: string;
  status: TimelineStatus;
  detail?: ReactNode;
};

export type ModernTimelineProps = {
  items: TimelineItem[];
  title?: string;
  subtitle?: string;
  className?: string;
  selectedId?: string;
  onItemClick?: (item: TimelineItem) => void;
};

const STATUS_LABEL: Record<TimelineStatus, string> = {
  completed: 'Ferdig',
  current: 'Under arbeid',
  upcoming: 'Planlagt',
};

const STATUS_CLASS: Record<TimelineStatus, string> = {
  completed: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
  current: 'bg-brand-accent-soft text-brand-accent',
  upcoming: 'bg-muted text-muted-foreground',
};

const DOT_CLASS: Record<TimelineStatus, string> = {
  completed: 'border-emerald-600 bg-emerald-600 dark:border-emerald-500 dark:bg-emerald-500',
  current: 'border-brand-accent bg-brand-accent shadow-[0_0_0_6px] shadow-brand-accent/20',
  upcoming: 'border-brand/35 bg-background dark:border-muted-foreground/45 dark:bg-card',
};

/**
 * Modern Timeline (21st.dev / Caio Bonato).
 * Aesthetic alternating roadmap — typography-led, no card chrome.
 */
export function Timeline({
  items,
  title,
  subtitle,
  className,
  selectedId,
  onItemClick,
}: ModernTimelineProps) {
  return (
    <section className={cn('relative', className)}>
      {(title || subtitle) && (
        <header className="mx-auto mb-16 max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent">Veikart</p>
          {title ? (
            <>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
                <TextGradient as="span" palette="brand" duration={8}>
                  {title}
                </TextGradient>
              </h2>
              <LandingHeadingRule className="landing-heading-rule--center" />
            </>
          ) : null}
          {subtitle ? (
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{subtitle}</p>
          ) : null}
        </header>
      )}

      <ol className="relative mx-auto max-w-5xl">
        <div
          className="pointer-events-none absolute bottom-4 left-4 top-4 w-px bg-gradient-to-b from-brand-accent via-brand/40 to-transparent sm:left-1/2 sm:-translate-x-px"
          aria-hidden
        />

        {items.map((item, index) => {
          const isLeft = index % 2 === 0;
          const selected = Boolean(selectedId && item.id && selectedId === item.id);

          return (
            <li
              key={item.id ?? `${item.date}-${item.title}`}
              role={onItemClick ? 'button' : undefined}
              tabIndex={onItemClick ? 0 : undefined}
              aria-pressed={onItemClick ? selected : undefined}
              onClick={onItemClick ? () => onItemClick(item) : undefined}
              onKeyDown={
                onItemClick
                  ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onItemClick(item);
                      }
                    }
                  : undefined
              }
              className={cn(
                'relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-5 pb-14 last:pb-2 sm:grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] sm:gap-10',
                onItemClick && 'cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring',
                selected && 'ring-1 ring-brand/25',
              )}
            >
              <div className="hidden pt-0.5 sm:block">
                {isLeft ? <TimelineCopy item={item} align="right" /> : <span className="sr-only" />}
              </div>

              <div className="relative z-10 col-start-1 row-start-1 flex justify-center pt-1.5 sm:col-start-2">
                <span
                  className={cn('block h-4 w-4 rounded-full border-2', DOT_CLASS[item.status])}
                  aria-hidden
                />
              </div>

              <div className="col-start-2 row-start-1 sm:col-start-3">
                <div className="sm:hidden">
                  <TimelineCopy item={item} align="left" />
                </div>
                <div className="hidden sm:block">
                  {!isLeft ? <TimelineCopy item={item} align="left" /> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function TimelineCopy({
  item,
  align,
}: {
  item: TimelineItem;
  align: 'left' | 'right';
}) {
  const statusLabel = STATUS_LABEL[item.status];
  const categoryDiffers = Boolean(item.category) && item.category !== statusLabel;

  return (
    <article className={cn('max-w-md', align === 'right' && 'sm:ml-auto')}>
      <div
        className={cn(
          'flex flex-wrap items-center gap-2',
          align === 'right' && 'sm:justify-end',
        )}
      >
        {categoryDiffers ? (
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {item.category}
          </span>
        ) : null}
        {item.date ? <span className="text-xs text-muted-foreground/80">{item.date}</span> : null}
        <span
          className={cn(
            'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold',
            STATUS_CLASS[item.status],
          )}
        >
          {statusLabel}
        </span>
      </div>
      <h3 className="mt-2 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
        {item.title}
      </h3>
      <p className="mt-2 text-base leading-relaxed text-muted-foreground">{item.description}</p>
      {item.detail ? (
        <div className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.detail}</div>
      ) : null}
    </article>
  );
}

export { Timeline as ModernTimeline };
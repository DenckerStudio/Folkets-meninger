'use client';

/**
 * Stacked Empty State — 21st.dev (@kokonutd/kokonut-stacked-empty-state)
 * @see https://21st.dev/@kokonutd/components/kokonut-stacked-empty-state
 * @license MIT — Kokonut UI (see empty-state/LICENSE in 21st archive)
 */
import { type LucideIcon, PenLine } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ResearchStackedEmptyStateProps = Omit<
  ComponentProps<'div'>,
  'children' | 'title'
> & {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  actions?: ReactNode | null;
  className?: string;
};

const BACK_CARD =
  'absolute top-4 h-[78px] w-[128px] rounded-xl border border-border/60 bg-muted/50 motion-safe:transition-[rotate,translate] motion-safe:duration-300 motion-safe:ease-out motion-reduce:transition-none';

const DOT =
  'size-4 rounded-full bg-muted ring-2 ring-card';

const LINE = 'h-2 rounded-full bg-muted';

function StackedCards({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div aria-hidden="true" className="relative h-[104px] w-[208px]">
      <div
        className={cn(
          BACK_CARD,
          'left-1 -rotate-6 group-hover/empty:-translate-x-1 group-hover/empty:-rotate-9 motion-reduce:group-hover/empty:translate-x-0 motion-reduce:group-hover/empty:rotate-[-6deg]',
        )}
      />
      <div
        className={cn(
          BACK_CARD,
          'right-1 rotate-6 group-hover/empty:translate-x-1 group-hover/empty:rotate-9 motion-reduce:group-hover/empty:translate-x-0 motion-reduce:group-hover/empty:rotate-[6deg]',
        )}
      />
      <div className="absolute top-0 left-1/2 flex h-[96px] w-[144px] -translate-x-1/2 flex-col justify-between rounded-xl border border-dashed border-border bg-card p-3 group-hover/empty:-translate-y-0.5 motion-safe:transition-[translate] motion-safe:duration-300 motion-reduce:group-hover/empty:translate-y-0">
        <div className="flex items-center justify-between">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-white">
            <Icon className="size-4" strokeWidth={2.5} aria-hidden />
          </span>
          <span className="flex -space-x-1.5">
            <span className={DOT} />
            <span className={DOT} />
            <span className={DOT} />
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={cn(LINE, 'w-20')} />
          <span className={cn(LINE, 'w-12')} />
        </div>
      </div>
    </div>
  );
}

export function ResearchStackedEmptyState({
  icon = PenLine,
  title,
  description,
  actions,
  className,
  ...props
}: ResearchStackedEmptyStateProps) {
  return (
    <div
      {...props}
      className={cn(
        'group/empty flex flex-col items-center justify-center px-4 py-6 text-center',
        className,
      )}
    >
      <StackedCards icon={icon} />
      <p className="mt-5 text-[15px] font-medium text-foreground">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-balance text-[13.5px] text-muted-foreground">
          {description}
        </p>
      ) : null}
      {actions === null ? null : actions ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
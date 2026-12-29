'use client';

/**
 * Stacked Empty State (21st.dev / Kokonut UI)
 * https://21st.dev/@kokonutd/components/kokonut-stacked-empty-state
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-empty-state
 */
import { type LucideIcon, PenLine } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface AdminStackedEmptyStateProps
  extends Omit<ComponentProps<'div'>, 'children' | 'title'> {
  icon?: LucideIcon;
  title?: string;
  description?: ReactNode;
  actions?: ReactNode | null;
  className?: string;
}

const BACK_CARD =
  'absolute top-4 h-[78px] w-[128px] rounded-xl border border-border/80 bg-muted/60 motion-safe:transition-[rotate,translate] motion-safe:duration-300 motion-safe:ease-out';

const DOT = 'size-4 rounded-full bg-muted ring-2 ring-card';

const LINE = 'h-2 rounded-full bg-muted';

function StackedCards({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div aria-hidden="true" className="relative h-[104px] w-[208px]">
      <div
        className={cn(
          BACK_CARD,
          'left-1 -rotate-6 group-hover/empty:-translate-x-1 group-hover/empty:-rotate-9 motion-reduce:transform-none',
        )}
      />
      <div
        className={cn(
          BACK_CARD,
          'right-1 rotate-6 group-hover/empty:translate-x-1 group-hover/empty:rotate-9 motion-reduce:transform-none',
        )}
      />
      <div className="absolute top-0 left-1/2 flex h-[96px] w-[144px] -translate-x-1/2 flex-col justify-between rounded-xl border border-dashed border-border bg-card p-3 group-hover/empty:-translate-y-0.5 motion-safe:transition-[translate] motion-safe:duration-300 motion-safe:ease-out motion-reduce:transform-none">
        <div className="flex items-center justify-between">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-brand-foreground">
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

export function AdminStackedEmptyState({
  icon = PenLine,
  title = 'Ingenting her ennå',
  description,
  actions = null,
  className,
  ...props
}: AdminStackedEmptyStateProps) {
  return (
    <div
      {...props}
      className={cn(
        'group/empty flex flex-col items-center justify-center px-4 text-center',
        className,
      )}
      role="status"
    >
      <StackedCards icon={icon} />
      <p className="mt-5 text-[15px] font-medium text-foreground">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-balance text-[13.5px] text-muted-foreground">
          {description}
        </p>
      ) : null}
      {actions ? <div className="mt-5 flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
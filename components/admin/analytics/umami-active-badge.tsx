'use client';

import { cn } from '@/lib/utils';

type UmamiActiveBadgeProps = {
  count: number | null;
  loading?: boolean;
};

export function UmamiActiveBadge({ count, loading = false }: UmamiActiveBadgeProps) {
  if (loading) {
    return (
      <span
        className="inline-flex min-h-11 items-center rounded-full border border-border bg-muted/40 px-3 text-sm text-muted-foreground"
        role="status"
      >
        Sanntid …
      </span>
    );
  }

  if (count === null) {
    return null;
  }

  const live = count > 0;

  return (
    <span
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium tabular-nums',
        live
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
          : 'border-border bg-muted/40 text-muted-foreground',
      )}
      role="status"
    >
      <span
        className={cn('h-2 w-2 shrink-0 rounded-full', live ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/50')}
        aria-hidden
      />
      {count.toLocaleString('nb-NO')} aktive nå
    </span>
  );
}
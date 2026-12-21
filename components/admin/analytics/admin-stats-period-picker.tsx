'use client';

import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

const PERIOD_OPTIONS: AdminStatsPeriodDays[] = [7, 30, 90];

type AdminStatsPeriodPickerProps = {
  periodDays: AdminStatsPeriodDays;
  onPeriodChange: (days: AdminStatsPeriodDays) => void;
  loading?: boolean;
  className?: string;
  /** Accessible name for the control group. */
  ariaLabel?: string;
};

export function AdminStatsPeriodPicker({
  periodDays,
  onPeriodChange,
  loading = false,
  className,
  ariaLabel = 'Velg periode for nøkkeltall',
}: AdminStatsPeriodPickerProps) {
  return (
    <div
      className={cn(
        '-mx-1 flex gap-1 overflow-x-auto rounded-lg border border-border bg-muted/40 p-1 [scrollbar-width:none] sm:mx-0 sm:inline-flex sm:overflow-visible [&::-webkit-scrollbar]:hidden',
        className,
      )}
      role="group"
      aria-label={ariaLabel}
    >
      {PERIOD_OPTIONS.map((days) => {
        const selected = periodDays === days;
        return (
          <button
            key={days}
            type="button"
            disabled={loading}
            onClick={() => onPeriodChange(days)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center rounded-md px-3 text-sm font-medium transition-colors',
              VURDER_FOCUS_RING,
              selected
                ? 'bg-card text-brand shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {days} dager
          </button>
        );
      })}
    </div>
  );
}
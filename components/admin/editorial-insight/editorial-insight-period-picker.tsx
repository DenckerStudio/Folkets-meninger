'use client';

import {
  EDITORIAL_INSIGHT_PERIOD_OPTIONS,
  type EditorialInsightPeriodDays,
} from '@/lib/admin/editorial-insight/period';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type EditorialInsightPeriodPickerProps = {
  periodDays: EditorialInsightPeriodDays;
  onPeriodChange: (days: EditorialInsightPeriodDays) => void;
  loading?: boolean;
};

export function EditorialInsightPeriodPicker({
  periodDays,
  onPeriodChange,
  loading = false,
}: EditorialInsightPeriodPickerProps) {
  return (
    <div
      className="inline-flex gap-1 rounded-lg border border-border bg-muted/40 p-1"
      role="group"
      aria-label="Velg tidsperiode for innsikt"
    >
      {EDITORIAL_INSIGHT_PERIOD_OPTIONS.map((days) => {
        const selected = periodDays === days;
        return (
          <button
            key={days}
            type="button"
            disabled={loading}
            onClick={() => onPeriodChange(days)}
            className={cn(
              'inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors',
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
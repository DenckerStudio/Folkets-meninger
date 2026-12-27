'use client';

import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { AdminStatsPeriodPicker } from '@/components/admin/analytics/admin-stats-period-picker';
import { UmamiActiveBadge } from '@/components/admin/analytics/umami-active-badge';

type Props = {
  periodDays: AdminStatsPeriodDays;
  onPeriodChange: (days: AdminStatsPeriodDays) => void;
  periodLoading?: boolean;
  activeVisitors: number | null;
  activeVisitorsLoading: boolean;
};

export function AdminStatistikkPeriodToolbar({
  periodDays,
  onPeriodChange,
  periodLoading = false,
  activeVisitors,
  activeVisitorsLoading,
}: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <UmamiActiveBadge count={activeVisitors} loading={activeVisitorsLoading} />
        <AdminStatsPeriodPicker
          periodDays={periodDays}
          onPeriodChange={onPeriodChange}
          loading={periodLoading}
          ariaLabel="Velg statistikkperiode"
        />
      </div>
      <p className="text-xs text-muted-foreground sm:max-w-md sm:text-right">
        «Aktive nå» er sanntid fra Umami. De fleste tall følger valgt periode (
        {periodDays} dager). Shlink (delingsfanen) og «Innlogget» (siste 30 dager) er unntak.
      </p>
    </div>
  );
}
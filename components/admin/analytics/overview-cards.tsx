'use client';

import { AdminMagicCard, AdminNumberTicker } from '@/components/admin/animated';
import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';

type OverviewCardsProps = {
  user: NonNullable<AdminAnalyticsOverview['user']>;
  traffic: NonNullable<AdminAnalyticsOverview['traffic']>;
  periodDays: AdminStatsPeriodDays;
};

type StatCardProps = {
  label: string;
  value: number;
  caption?: string;
};

function StatCard({ label, value, caption }: StatCardProps) {
  return (
    <AdminMagicCard className="min-w-0 rounded-xl shadow-sm">
      <div className="p-3 sm:p-4">
        <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
        <p className="mt-1 text-xl font-semibold tabular-nums text-foreground break-all sm:text-2xl">
          <AdminNumberTicker value={value} className="text-xl font-semibold sm:text-2xl" />
        </p>
        {caption ? <p className="mt-2 text-xs text-muted-foreground">{caption}</p> : null}
        {value === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground" role="status">
            Ingen registrert ennå.
          </p>
        ) : null}
      </div>
    </AdminMagicCard>
  );
}

/** Sekundære tall (besøk, innlogging, Stemme+) under plattform-nøkkeltall. */
export function OverviewCards({ user, traffic, periodDays }: OverviewCardsProps) {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-foreground">
        Engasjement og trafikk ({periodDays} dager)
      </h2>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
        <StatCard
          label="Sidevisninger"
          value={traffic.pageViews}
          caption="Førsteparts telling i valgt periode."
        />
        <StatCard
          label="Unike besøkende"
          value={traffic.uniqueVisitors}
          caption="Førsteparts i valgt periode."
        />
        <StatCard
          label="Innlogget"
          value={user.signedInLast30Days}
          caption="Alltid siste 30 dager (uavhengig av periodefilter)."
        />
        <StatCard
          label="Inaktive"
          value={user.inactiveApprox}
          caption={`Ingen innlogging på ${user.inactiveDaysThreshold} dager, eller aldri.`}
        />
        <StatCard label="Stemme+" value={user.stemmePlus} />
        <StatCard label="Klikk på delingslenker" value={traffic.shareClicks} />
      </div>
    </div>
  );
}
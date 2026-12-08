import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';

type OverviewCardsProps = {
  user: NonNullable<AdminAnalyticsOverview['user']>;
  traffic: NonNullable<AdminAnalyticsOverview['traffic']>;
};

type StatCardProps = {
  label: string;
  value: number;
  caption?: string;
};

function StatCard({ label, value, caption }: StatCardProps) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4">
      <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-foreground break-all sm:text-2xl">
        {value.toLocaleString('nb-NO')}
      </p>
      {caption ? <p className="mt-2 text-xs text-muted-foreground">{caption}</p> : null}
      {value === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          Ingen registrert ennå.
        </p>
      ) : null}
    </div>
  );
}

/** Sekundære tall (besøk, innlogging, Stemme+) under plattform-nøkkeltall. */
export function OverviewCards({ user, traffic }: OverviewCardsProps) {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-foreground">Engasjement og trafikk (30 dager)</h2>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
        <StatCard label="Sidevisninger" value={traffic.pageViews} caption="Førsteparts telling." />
        <StatCard label="Unike besøkende" value={traffic.uniqueVisitors} />
        <StatCard label="Innlogget" value={user.signedInLast30Days} caption="Siste 30 dager." />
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
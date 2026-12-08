import type { UmamiAdminStatsResult } from '@/lib/admin/analytics/umami-admin-stats';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { ResponsiveRankedTable } from '@/components/admin/analytics/responsive-ranked-table';

type UmamiVisitsCardProps = {
  umami: UmamiAdminStatsResult | { status: 'loading' };
  periodDays: AdminStatsPeriodDays;
};

export function UmamiVisitsCard({ umami, periodDays }: UmamiVisitsCardProps) {
  if (umami.status === 'loading') {
    return (
      <div className="rounded-xl border border-border bg-muted/20 p-4">
        <h2 className="text-sm font-semibold text-foreground">Besøk (Umami)</h2>
        <p className="mt-2 text-sm text-muted-foreground" role="status">
          Laster besøkstall …
        </p>
      </div>
    );
  }

  if (umami.status === 'error') {
    return (
      <div className="rounded-xl border border-border bg-muted/20 p-4">
        <h2 className="text-sm font-semibold text-foreground">Besøk (Umami)</h2>
        <p className="mt-2 text-sm text-destructive" role="alert">
          Kunne ikke hente besøkstall
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Plattformtall fra databasen vises som normalt. Prøv igjen senere eller bruk lenken til Umami.
        </p>
      </div>
    );
  }

  if (umami.status === 'not_configured') {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
        <h2 className="text-sm font-semibold text-foreground">Besøk (Umami)</h2>
        <p className="mt-2 text-sm text-muted-foreground">Ikke konfigurert</p>
        <p className="mt-2 text-xs text-muted-foreground">
          For å hente besøkstal i admin trengs miljøvariablene{' '}
          {umami.missingEnvKeys.map((key) => (
            <code key={key} className="mr-1 rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
              {key}
            </code>
          ))}
          (verdier settes kun på server).
        </p>
      </div>
    );
  }

  const { data } = umami;

  return (
    <div className="min-w-0 space-y-6 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Besøk (Umami)</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Siste {periodDays} dager — anonyme aggregater fra Umami.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Besøk</dt>
          <dd className="text-lg font-semibold tabular-nums text-foreground break-all sm:text-xl">
            {data.visits.toLocaleString('nb-NO')}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Sidevisninger</dt>
          <dd className="text-lg font-semibold tabular-nums text-foreground break-all sm:text-xl">
            {data.pageViews.toLocaleString('nb-NO')}
          </dd>
        </div>
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <dt className="text-xs text-muted-foreground">Unike besøkende</dt>
          <dd className="text-lg font-semibold tabular-nums text-foreground break-all sm:text-xl">
            {data.uniqueVisitors.toLocaleString('nb-NO')}
          </dd>
        </div>
      </dl>

      {data.visits === 0 && data.pageViews === 0 && data.uniqueVisitors === 0 ? (
        <p className="text-sm text-muted-foreground" role="status">
          Ingen besøk registrert i perioden.
        </p>
      ) : null}

      <ResponsiveRankedTable
        title="Toppsider"
        nameLabel="Sti"
        valueLabel="Visninger"
        rows={data.topPages.map((row) => ({
          id: row.path,
          name: row.path,
          value: row.views,
        }))}
      />
      <ResponsiveRankedTable
        title="Kilder"
        nameLabel="Kilde"
        valueLabel="Visninger"
        nameMono={false}
        rows={data.topSources.map((row) => ({
          id: row.source,
          name: row.source,
          value: row.views,
        }))}
      />
    </div>
  );
}
import type { UmamiAdminStatsResult } from '@/lib/admin/analytics/umami-admin-stats';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';

type UmamiVisitsCardProps = {
  umami: UmamiAdminStatsResult | { status: 'loading' };
  periodDays: AdminStatsPeriodDays;
};

function RankedTable({
  title,
  rows,
  valueLabel,
  nameLabel,
}: {
  title: string;
  rows: Array<{ name: string; views: number }>;
  nameLabel: string;
  valueLabel: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen data for {title.toLowerCase()} i perioden.
      </p>
    );
  }
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-foreground">{title}</h3>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left">
              <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                {nameLabel}
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground text-right">
                {valueLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className="border-b border-border last:border-0">
                <td className="max-w-[14rem] truncate px-4 py-2.5 font-mono text-xs text-foreground sm:max-w-none sm:text-sm">
                  {row.name}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                  {row.views.toLocaleString('nb-NO')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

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
    <div className="space-y-6 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Besøk (Umami)</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Siste {periodDays} dager — anonyme aggregater fra Umami.
        </p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Besøk</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">
            {data.visits.toLocaleString('nb-NO')}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Sidevisninger</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">
            {data.pageViews.toLocaleString('nb-NO')}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Unike besøkende</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">
            {data.uniqueVisitors.toLocaleString('nb-NO')}
          </dd>
        </div>
      </dl>

      {(data.visits === 0 && data.pageViews === 0 && data.uniqueVisitors === 0) ? (
        <p className="text-sm text-muted-foreground" role="status">
          Ingen besøk registrert i perioden.
        </p>
      ) : null}

      <RankedTable
        title="Toppsider"
        nameLabel="Sti"
        valueLabel="Visninger"
        rows={data.topPages.map((row) => ({ name: row.path, views: row.views }))}
      />
      <RankedTable
        title="Kilder"
        nameLabel="Kilde"
        valueLabel="Visninger"
        rows={data.topSources.map((row) => ({ name: row.source, views: row.views }))}
      />
    </div>
  );
}
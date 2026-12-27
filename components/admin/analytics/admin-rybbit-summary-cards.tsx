'use client';

import { formatIntNb } from '@/lib/admin/system-health/format';
import type { AdminTrafficInsightsResult } from '@/lib/admin/analytics/traffic-insights.shared';

type Props = {
  rybbit: AdminTrafficInsightsResult['rybbit'];
  periodDays: number;
};

export function AdminRybbitSummaryCards({ rybbit, periodDays }: Props) {
  if (rybbit.status === 'not_configured') {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Rybbit er ikke konfigurert i miljøet (
        <code className="rounded bg-muted px-1 font-mono text-[11px]">RYBBIT_LAN_URL</code>,{' '}
        <code className="rounded bg-muted px-1 font-mono text-[11px]">RYBBIT_SITE_ID</code>).
      </p>
    );
  }
  if (rybbit.status === 'unavailable') {
    return (
      <p className="text-sm text-destructive" role="alert">
        Kunne ikke hente Rybbit-tall for perioden.
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Trafikk (Rybbit)</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Primær kilde — siste {periodDays} dager.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
        <article className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4">
          <p className="text-xs font-medium text-muted-foreground sm:text-sm">Besøk</p>
          <p className="mt-2 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
            {formatIntNb(rybbit.sessions)}
          </p>
        </article>
        <article className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4">
          <p className="text-xs font-medium text-muted-foreground sm:text-sm">Sidevisninger</p>
          <p className="mt-2 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
            {formatIntNb(rybbit.pageviews)}
          </p>
        </article>
        <article className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4">
          <p className="text-xs font-medium text-muted-foreground sm:text-sm">Brukere</p>
          <p className="mt-2 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
            {formatIntNb(rybbit.users)}
          </p>
        </article>
      </div>
      <p className="text-xs text-muted-foreground">
        <a
          href={rybbit.adminUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-brand hover:underline"
        >
          Åpne full Rybbit-analyse
          <span aria-hidden="true"> ↗</span>
        </a>
      </p>
    </div>
  );
}
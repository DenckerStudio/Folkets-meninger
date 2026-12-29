'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, RefreshCw, Sparkles } from 'lucide-react';
import { AdminCompactHealthStrip } from '@/components/admin/oversikt/admin-compact-health-strip';
import {
  AdminEmptyState,
  AdminMagicCard,
  AdminNumberTicker,
  AdminOversiktLoadingSkeleton,
} from '@/components/admin/animated';
import { AdminAnimatedGroup } from '@/components/admin/animated/animated-group';
import { AdminInView } from '@/components/admin/animated/in-view';
import type { AdminOversiktPayload } from '@/lib/admin/oversikt/types';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { formatIntNb, formatSystemHealthUpdatedAt } from '@/lib/admin/system-health/format';
import type { SystemHealthRybbit } from '@/lib/admin/system-health/types';
import { cn } from '@/lib/utils';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: AdminOversiktPayload; staleWarning?: string };

function rybbitLine(label: string, rybbit: SystemHealthRybbit): React.ReactNode {
  if (rybbit.status === 'not_configured') {
    return (
      <p className="text-sm text-muted-foreground">
        {label}: <span className="text-foreground">Ikke konfigurert</span>
      </p>
    );
  }
  if (rybbit.status === 'unavailable') {
    return (
      <p className="text-sm text-muted-foreground">
        {label}: <span className="text-destructive">Utilgjengelig</span>
      </p>
    );
  }
  if (rybbit.status !== 'ready') {
    return null;
  }
  return (
    <p className="text-sm text-muted-foreground">
      {label}:{' '}
      <span className="font-medium tabular-nums text-foreground">
        {formatIntNb(rybbit.pageviews)}
      </span>{' '}
      sidevisninger · {formatIntNb(rybbit.sessions)} besøk · {formatIntNb(rybbit.users)} brukere
    </p>
  );
}

type AdminDagensGjoremalDashboardProps = {
  /** For e2e: overstyr API-bane (standard /api/admin/oversikt). */
  fetchPath?: string;
};

export function AdminDagensGjoremalDashboard({
  fetchPath = '/api/admin/oversikt',
}: AdminDagensGjoremalDashboardProps) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      setRefreshing(true);
      try {
        const res = await fetch(fetchPath, { cache: 'no-store' });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          const message =
            typeof body.error === 'string' ? body.error : 'Kunne ikke laste oversikten.';
          setLoadState((prev) => {
            if (mode === 'refresh' && prev.status === 'ready') {
              return { ...prev, staleWarning: message };
            }
            return { status: 'error', message };
          });
          return;
        }
        const data = (await res.json()) as AdminOversiktPayload;
        setLoadState({ status: 'ready', data });
      } catch {
        const message = 'Kunne ikke laste oversikten.';
        setLoadState((prev) => {
          if (mode === 'refresh' && prev.status === 'ready') {
            return { ...prev, staleWarning: message };
          }
          return { status: 'error', message };
        });
      } finally {
        setRefreshing(false);
      }
    },
    [fetchPath],
  );

  useEffect(() => {
    void load('initial');
  }, [load]);

  const data = loadState.status === 'ready' ? loadState.data : null;
  const staleWarning = loadState.status === 'ready' ? loadState.staleWarning : undefined;

  const personvernAlerts =
    data?.personvern.status === 'ready' ? data.personvern.alerts : [];
  const personvernOverdue = personvernAlerts.filter((alert) => alert.overdue);
  const personvernApproaching = personvernAlerts.filter((alert) => !alert.overdue);
  const personvernHasFristAlerts = personvernOverdue.length > 0 || personvernApproaching.length > 0;

  return (
    <div className="space-y-8" data-testid="admin-dagens-gjoremal">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link
          href={adminHubRoutes.innhold.publiseringsstudio}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border bg-muted/30 px-3 text-sm font-medium hover:bg-muted/50"
        >
          Publiseringsstudio
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
        <button
          type="button"
          onClick={() => void load('refresh')}
          disabled={refreshing}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted/60 disabled:opacity-60"
        >
          <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} aria-hidden />
          Oppdater
        </button>
      </div>

      {staleWarning ? (
        <div
          className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-foreground"
          role="status"
          data-testid="admin-oversikt-stale-warning"
        >
          Oppdatering feilet: {staleWarning}. Viser forrige data.
        </div>
      ) : null}

      {loadState.status === 'loading' ? <AdminOversiktLoadingSkeleton /> : null}

      {loadState.status === 'error' ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4" role="alert">
          <p className="text-sm text-destructive">{loadState.message}</p>
          <button
            type="button"
            onClick={() => void load('initial')}
            className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium"
          >
            Prøv igjen
          </button>
        </div>
      ) : null}

      {data ? (
        <>
          {data.personvern.status === 'unavailable' ? (
            <div
              className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
              role="alert"
              data-testid="admin-oversikt-personvern-unavailable"
            >
              Kunne ikke laste personvernvarsler. Sjekk Henvendelser manuelt.
            </div>
          ) : null}

          {personvernHasFristAlerts ? (
            <section
              className={cn(
                'rounded-xl border p-4 shadow-sm',
                personvernOverdue.length > 0
                  ? 'border-destructive/40 bg-destructive/10'
                  : 'border-amber-500/50 bg-amber-500/10',
              )}
              aria-labelledby="admin-oversikt-personvern"
              data-testid="admin-oversikt-personvern-warning"
            >
              <h2
                id="admin-oversikt-personvern"
                className={cn(
                  'flex items-center gap-2 text-base font-semibold',
                  personvernOverdue.length > 0 ? 'text-destructive' : 'text-foreground',
                )}
              >
                <AlertTriangle
                  className={cn(
                    'h-5 w-5 shrink-0',
                    personvernOverdue.length > 0
                      ? 'text-destructive'
                      : 'text-amber-700 dark:text-amber-400',
                  )}
                  aria-hidden
                />
                Personvernfrister
              </h2>
              <ul className="mt-3 space-y-2">
                {personvernOverdue.map((alert) => (
                  <li key={`overdue-${alert.id}`} className="text-sm text-foreground">
                    Henvendelsen har passert svarfrist
                    {alert.deadlineLabel ? ` (${alert.deadlineLabel})` : ''}.
                  </li>
                ))}
                {personvernApproaching.map((alert) => (
                  <li key={`nearing-${alert.id}`} className="text-sm text-foreground">
                    Svarfrist{' '}
                    {alert.deadlineLabel ? (
                      <span className="font-medium">{alert.deadlineLabel}</span>
                    ) : null}{' '}
                    (om {alert.daysUntilDeadline} d.)
                  </li>
                ))}
              </ul>
              <Link
                href={`${adminHubRoutes.innhold.henvendelser}?fane=innspill`}
                className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
              >
                Gå til Henvendelser
              </Link>
            </section>
          ) : null}

          <section aria-labelledby="admin-oversikt-utkast">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="admin-oversikt-utkast" className="text-lg font-semibold text-foreground">
                  Ventende utkast
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Samme tall som Utkastkø i menyen — per type, med snarvei til neste eller innboks.
                </p>
              </div>
              <Link
                href={godkjenningHref()}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border bg-muted/30 px-3 text-sm font-medium hover:bg-muted/50"
              >
                Åpne utkastkøen ({formatIntNb(data.drafts.totalPending)})
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>

            {data.drafts.status === 'unavailable' ? (
              <p className="text-sm text-destructive" role="alert">
                Kunne ikke laste utkasttelling. Resten av oversikten er tilgjengelig.
              </p>
            ) : null}

            {data.drafts.status === 'ready' && data.drafts.totalPending === 0 ? (
              <AdminEmptyState
                title="Ingen ventende utkast"
                description="Når nye utkast kommer inn, vises de her med antall og snarvei til neste i køen."
              />
            ) : null}

            {data.drafts.status === 'ready' && data.drafts.totalPending > 0 ? (
              <AdminAnimatedGroup
                className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
                preset="slide"
              >
                {data.drafts.items.map((row) => (
                  <AdminMagicCard
                    key={row.bucketId}
                    data-testid={`admin-oversikt-draft-${row.bucketId}`}
                    className="flex flex-col rounded-xl shadow-sm"
                  >
                    <article className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-foreground">{row.label}</h3>
                        <p
                          className="text-2xl font-semibold tabular-nums text-foreground"
                          aria-label={`${row.pendingCount} ventende`}
                        >
                          <AdminNumberTicker value={row.pendingCount} />
                        </p>
                      </div>
                      {row.pendingCount === 0 ? (
                        <p className="mt-2 text-sm text-muted-foreground">Ingen i køen</p>
                      ) : (
                        <div className="mt-3 flex flex-1 flex-col justify-end gap-2">
                          {row.nextTitle ? (
                            <p className="line-clamp-2 text-xs text-muted-foreground">{row.nextTitle}</p>
                          ) : null}
                          {row.nextHref ? (
                            <Link
                              href={row.nextHref}
                              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-3 text-sm font-medium text-brand-foreground hover:opacity-90"
                              data-testid={`admin-oversikt-apne-neste-${row.bucketId}`}
                            >
                              {row.openAction === 'innboks' ? 'Åpne innboks' : 'Åpne neste'}
                            </Link>
                          ) : null}
                        </div>
                      )}
                    </article>
                  </AdminMagicCard>
                ))}
              </AdminAnimatedGroup>
            ) : null}
          </section>

          <AdminInView as="section" aria-labelledby="admin-oversikt-helse">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <h2 id="admin-oversikt-helse" className="text-sm font-semibold text-foreground">
                Drift
              </h2>
              <p className="text-xs text-muted-foreground">
                Oppdatert {formatSystemHealthUpdatedAt(data.health.updatedAt)}
              </p>
            </div>
            <AdminCompactHealthStrip
              n8n={data.health.n8n}
              glitchtip={data.health.glitchtip}
              uptimeKuma={data.health.uptimeKuma}
              localAi={data.health.localAi}
            />
          </AdminInView>

          <section
            aria-labelledby="admin-oversikt-aktivitet"
            className="rounded-xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2
                  id="admin-oversikt-aktivitet"
                  className="flex items-center gap-2 text-lg font-semibold text-foreground"
                >
                  <Sparkles className="h-5 w-5 text-brand" aria-hidden />
                  Aktivitet
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Rybbit-analyse og nye stemmer. Hver kilde lastes for seg; feil én blokkering stopper
                  ikke de andre.
                </p>
              </div>
              <Link
                href={adminHubRoutes.statistikk}
                className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:opacity-90"
              >
                Mer statistikk
              </Link>
            </div>

            <div className="mt-4 space-y-2" data-testid="admin-oversikt-activity">
              {rybbitLine('Siste 24 timer (Rybbit)', data.rybbit.last24Hours)}
              {rybbitLine('Siste 7 dager (Rybbit)', data.rybbit.last7Days)}
              {data.votes.status === 'unavailable' ? (
                <p className="text-sm text-muted-foreground">
                  Nye stemmer: <span className="text-destructive">Utilgjengelig</span>
                </p>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Nye stemmer siste 24 t:{' '}
                    <span className="font-medium tabular-nums text-foreground">
                      {data.votes.last24Hours === null
                        ? '—'
                        : formatIntNb(data.votes.last24Hours)}
                    </span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Nye stemmer siste 7 d:{' '}
                    <span className="font-medium tabular-nums text-foreground">
                      {data.votes.last7Days === null ? '—' : formatIntNb(data.votes.last7Days)}
                    </span>
                  </p>
                </>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
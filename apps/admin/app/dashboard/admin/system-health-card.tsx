'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, ExternalLink, RefreshCw } from 'lucide-react';
import {
  formatCountWithCap,
  formatIntNb,
  formatSystemHealthUpdatedAt,
  n8nStatusLabel,
} from '@/lib/admin/system-health/format';
import type { SystemHealthSnapshot } from '@/lib/admin/system-health/types';
import { cn } from '@/lib/utils';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SystemHealthSnapshot };

function ServiceStateMessage({ label }: { label: string }) {
  return <p className="text-sm font-medium text-muted-foreground">{label}</p>;
}

function ExternalServiceLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:opacity-90"
    >
      {label}
      <ExternalLink className="h-4 w-4" aria-hidden />
    </a>
  );
}

function MetricTile({
  title,
  children,
  footer,
}: {
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <article className="flex min-h-full flex-col rounded-lg border border-border bg-muted/20 p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="mt-2 flex-1 space-y-1">{children}</div>
      {footer ? <div className="mt-3 border-t border-border pt-3">{footer}</div> : null}
    </article>
  );
}

export function AdminSystemHealthCard() {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/system-health', { cache: 'no-store' });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setLoadState({
          status: 'error',
          message: typeof body.error === 'string' ? body.error : 'Kunne ikke laste systemhelse.',
        });
        return;
      }
      const data = (await res.json()) as SystemHealthSnapshot;
      setLoadState({ status: 'ready', data });
    } catch {
      setLoadState({ status: 'error', message: 'Kunne ikke laste systemhelse.' });
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const snapshot = loadState.status === 'ready' ? loadState.data : null;

  return (
    <section
      className="rounded-xl border border-border bg-card p-5 shadow-sm"
      aria-labelledby="admin-oversikt-systemhelse"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="admin-oversikt-systemhelse"
            className="flex items-center gap-2 text-lg font-semibold text-foreground"
          >
            <Activity className="h-5 w-5 text-brand" aria-hidden />
            Systemhelse
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Rask driftsstatus for n8n, feilsporing, analyse og ventende redaksjonsutkast.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center">
          {snapshot ? (
            <p className="text-xs text-muted-foreground">
              Sist oppdatert {formatSystemHealthUpdatedAt(snapshot.updatedAt)}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => void load()}
            disabled={refreshing}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted/60 disabled:opacity-60"
          >
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} aria-hidden />
            Oppdater
          </button>
        </div>
      </div>

      {loadState.status === 'loading' ? (
        <p className="mt-6 text-sm text-muted-foreground" role="status">
          Laster systemhelse …
        </p>
      ) : null}

      {loadState.status === 'error' ? (
        <p className="mt-6 text-sm text-destructive" role="alert">
          {loadState.message}
        </p>
      ) : null}

      {snapshot ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricTile
            title="n8n"
            footer={
              snapshot.n8n.status === 'ready' ? (
                <ExternalServiceLink href={snapshot.n8n.adminUrl} label="Åpne n8n" />
              ) : undefined
            }
          >
            {snapshot.n8n.status === 'not_configured' ? (
              <ServiceStateMessage label="Ikke konfigurert" />
            ) : null}
            {snapshot.n8n.status === 'unavailable' ? (
              <ServiceStateMessage label="Utilgjengelig" />
            ) : null}
            {snapshot.n8n.status === 'ready' ? (
              <>
                <p className="text-2xl font-semibold tabular-nums text-foreground">
                  {formatCountWithCap(
                    snapshot.n8n.failedLast24Hours,
                    snapshot.n8n.failedCountCapped,
                  )}
                </p>
                <p className="text-sm text-muted-foreground">Feilede kjøringer siste 24 t</p>
                {snapshot.n8n.recentRuns.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {snapshot.n8n.recentRuns.slice(0, 3).map((run) => (
                      <li key={run.id}>
                        {n8nStatusLabel(run.status)} · workflow{' '}
                        {run.workflowId ?? '—'}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">Ingen nylige kjøringer.</p>
                )}
              </>
            ) : null}
          </MetricTile>

          <MetricTile
            title="GlitchTip"
            footer={
              snapshot.glitchtip.status === 'ready' ? (
                <ExternalServiceLink href={snapshot.glitchtip.adminUrl} label="Åpne GlitchTip" />
              ) : undefined
            }
          >
            {snapshot.glitchtip.status === 'not_configured' ? (
              <ServiceStateMessage label="Ikke konfigurert" />
            ) : null}
            {snapshot.glitchtip.status === 'unavailable' ? (
              <ServiceStateMessage label="Utilgjengelig" />
            ) : null}
            {snapshot.glitchtip.status === 'ready' ? (
              <>
                <p className="text-2xl font-semibold tabular-nums text-foreground">
                  {formatCountWithCap(
                    snapshot.glitchtip.unresolvedIssues,
                    snapshot.glitchtip.unresolvedCountCapped,
                  )}
                </p>
                <p className="text-sm text-muted-foreground">Uløste feil</p>
              </>
            ) : null}
          </MetricTile>

          <MetricTile
            title="Rybbit"
            footer={
              snapshot.rybbit.status === 'ready' ? (
                <ExternalServiceLink href={snapshot.rybbit.adminUrl} label="Åpne Rybbit" />
              ) : undefined
            }
          >
            {snapshot.rybbit.status === 'not_configured' ? (
              <ServiceStateMessage label="Ikke konfigurert" />
            ) : null}
            {snapshot.rybbit.status === 'unavailable' ? (
              <ServiceStateMessage label="Utilgjengelig" />
            ) : null}
            {snapshot.rybbit.status === 'ready' ? (
              <>
                <p className="text-2xl font-semibold tabular-nums text-foreground">
                  {formatIntNb(snapshot.rybbit.pageviews)}
                </p>
                <p className="text-sm text-muted-foreground">
                  Sidevisninger siste {snapshot.rybbit.periodHours === 168 ? '7 d' : '24 t'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatIntNb(snapshot.rybbit.sessions)} besøk ·{' '}
                  {formatIntNb(snapshot.rybbit.users)} brukere
                </p>
              </>
            ) : null}
          </MetricTile>

          <MetricTile
            title="Ubehandlede utkast"
            footer={
              snapshot.editorialDrafts.status === 'ready' ? (
                <Link
                  href={snapshot.editorialDrafts.href}
                  className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:opacity-90"
                >
                  Åpne utkastkøen
                </Link>
              ) : undefined
            }
          >
            {snapshot.editorialDrafts.status === 'not_configured' ? (
              <ServiceStateMessage label="Ikke konfigurert" />
            ) : null}
            {snapshot.editorialDrafts.status === 'unavailable' ? (
              <ServiceStateMessage label="Utilgjengelig" />
            ) : null}
            {snapshot.editorialDrafts.status === 'ready' ? (
              <>
                <p className="text-2xl font-semibold tabular-nums text-foreground">
                  {formatIntNb(snapshot.editorialDrafts.pendingCount)}
                </p>
                <p className="text-sm text-muted-foreground">Ventende i Redaksjonspulten</p>
                {!snapshot.editorialDrafts.cmsConfigured ? (
                  <p className="text-xs text-muted-foreground">
                    CMS er ikke konfigurert — bloggutkast telles ikke med.
                  </p>
                ) : null}
              </>
            ) : null}
          </MetricTile>
        </div>
      ) : null}
    </section>
  );
}
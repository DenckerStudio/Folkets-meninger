'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import type { DriftUptimePayload } from '@/lib/admin/drift/types';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: DriftUptimePayload };

function toneForStatus(status: string): string {
  switch (status) {
    case 'up':
      return 'border-emerald-500/40 bg-emerald-500/10';
    case 'down':
      return 'border-destructive/40 bg-destructive/10';
    case 'pending':
    case 'maintenance':
      return 'border-amber-500/50 bg-amber-500/10';
    default:
      return 'border-border bg-muted/20';
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case 'up':
      return 'Oppe';
    case 'down':
      return 'Nede';
    case 'pending':
      return 'Venter';
    case 'maintenance':
      return 'Vedlikehold';
    default:
      return 'Ukjent';
  }
}

type Props = {
  fetchPath?: string;
  showDriftLink?: boolean;
  initialPayload?: DriftUptimePayload;
};

export function AdminUptimeServiceStrip({
  fetchPath = '/api/admin/drift/uptime',
  showDriftLink = true,
  initialPayload,
}: Props) {
  const [loadState, setLoadState] = useState<LoadState>(() =>
    initialPayload ? { status: 'ready', data: initialPayload } : { status: 'loading' },
  );

  const load = useCallback(async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(fetchPath, { cache: 'no-store', signal: controller.signal });
      if (!res.ok) {
        setLoadState({ status: 'error', message: 'Kunne ikke laste oppetid.' });
        return;
      }
      setLoadState({ status: 'ready', data: (await res.json()) as DriftUptimePayload });
    } catch {
      setLoadState({ status: 'error', message: 'Kunne ikke laste oppetid.' });
    } finally {
      window.clearTimeout(timeout);
    }
  }, [fetchPath]);

  useEffect(() => {
    if (initialPayload) return;
    void load();
  }, [initialPayload, load]);

  return (
    <section
      aria-label="Oppetid"
      data-testid="admin-uptime-service-strip"
      className="space-y-2 rounded-xl border border-border bg-card/60 p-3 shadow-sm sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Oppetid (Uptime Kuma)</h2>
        {showDriftLink ? (
          <Link
            href={adminHubRoutes.driftOgHelse}
            className={cn(
              'inline-flex min-h-11 items-center gap-1 text-xs font-medium text-brand hover:underline',
              VURDER_FOCUS_RING,
            )}
          >
            Drift og helse
          </Link>
        ) : null}
      </div>

      {loadState.status === 'loading' ? (
        <p className="text-sm text-muted-foreground" role="status">
          Laster oppetid …
        </p>
      ) : null}

      {loadState.status === 'error' ? (
        <p className="text-sm text-destructive" role="alert">
          {loadState.message}
        </p>
      ) : null}

      {loadState.status === 'ready' && loadState.data.status === 'not_configured' ? (
        <p className="text-sm text-muted-foreground" role="status">
          Uptime Kuma er ikke konfigurert (sett UPTIME_KUMA_ADMIN_URL og
          UPTIME_KUMA_STATUS_PAGE_SLUG).
        </p>
      ) : null}

      {loadState.status === 'ready' && loadState.data.status === 'unavailable' ? (
        <p className="text-sm text-destructive" role="alert">
          {loadState.data.message}
        </p>
      ) : null}

      {loadState.status === 'ready' && loadState.data.status === 'ready' ? (
        <>
          {!loadState.data.statusPageLinked ? (
            <p className="text-sm text-muted-foreground" role="status">
              Statusside er ikke koblet (mangler UPTIME_KUMA_STATUS_PAGE_SLUG) — ingen tjenester
              vises som «grønne» uten ekte data.
            </p>
          ) : null}
          {loadState.data.monitors.length === 0 ? (
            <p className="text-sm text-muted-foreground" role="status">
              Ingen monitorer på statussiden.
            </p>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
              {loadState.data.monitors.map((monitor) => (
                <div
                  key={monitor.id}
                  data-testid={`admin-uptime-monitor-${monitor.id}`}
                  className={cn(
                    'min-w-[9.5rem] shrink-0 rounded-lg border px-3 py-2',
                    toneForStatus(monitor.status),
                  )}
                >
                  <p className="truncate text-xs font-medium text-foreground">{monitor.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {statusLabel(monitor.status)}
                    {monitor.pingMs != null ? ` · ${monitor.pingMs} ms` : ''}
                  </p>
                  {monitor.historyHref ? (
                    <a
                      href={monitor.historyHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        'mt-2 inline-flex min-h-11 items-center gap-1 text-xs font-medium text-brand hover:underline',
                        VURDER_FOCUS_RING,
                      )}
                    >
                      Historikk
                      <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
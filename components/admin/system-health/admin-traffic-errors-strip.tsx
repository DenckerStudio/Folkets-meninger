'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  formatCountWithCap,
  formatIntNb,
  formatSystemHealthUpdatedAt,
} from '@/lib/admin/system-health/format';
import type { SystemHealthSnapshot } from '@/lib/admin/system-health/types';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SystemHealthSnapshot };

export function AdminTrafficErrorsStrip() {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/system-health?rybbitHours=168', { cache: 'no-store' });
      if (!res.ok) {
        setLoadState({ status: 'error', message: 'Kunne ikke laste eksterne tall.' });
        return;
      }
      setLoadState({ status: 'ready', data: (await res.json()) as SystemHealthSnapshot });
    } catch {
      setLoadState({ status: 'error', message: 'Kunne ikke laste eksterne tall.' });
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  if (loadState.status === 'loading') {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Laster Rybbit og GlitchTip …
      </p>
    );
  }

  if (loadState.status === 'error') {
    return (
      <p className="text-sm text-destructive" role="alert">
        {loadState.message}
      </p>
    );
  }

  const snapshot = loadState.data;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <article className="rounded-xl border border-border bg-muted/20 p-4">
        <h3 className="text-sm font-semibold text-foreground">Rybbit (7 d)</h3>
        {snapshot.rybbit.status === 'ready' ? (
          <>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
              {formatIntNb(snapshot.rybbit.pageviews)}
            </p>
            <p className="text-sm text-muted-foreground">Sidevisninger</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Ikke konfigurert eller utilgjengelig</p>
        )}
      </article>
      <article className="rounded-xl border border-border bg-muted/20 p-4">
        <h3 className="text-sm font-semibold text-foreground">GlitchTip</h3>
        {snapshot.glitchtip.status === 'ready' ? (
          <>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
              {formatCountWithCap(
                snapshot.glitchtip.unresolvedIssues,
                snapshot.glitchtip.unresolvedCountCapped,
              )}
            </p>
            <p className="text-sm text-muted-foreground">Uløste feil</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Ikke konfigurert eller utilgjengelig</p>
        )}
      </article>
      <p className="md:col-span-2 text-xs text-muted-foreground">
        Oppdatert {formatSystemHealthUpdatedAt(snapshot.updatedAt)}. Se også{' '}
        <Link href={adminHubRoutes.statistikk} className="text-brand hover:opacity-90">
          Statistikk
        </Link>{' '}
        og innebygde verktøy under Statistikk → Verktøy.
      </p>
    </div>
  );
}
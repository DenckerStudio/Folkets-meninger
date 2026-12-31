'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  formatCountWithCap,
  formatSystemHealthUpdatedAt,
  n8nStatusLabel,
  n8nHealthMessage,
  N8N_HEALTH_TITLE,
} from '@/lib/admin/system-health/format';
import type { SystemHealthSnapshot } from '@/lib/admin/system-health/types';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SystemHealthSnapshot };

export function AdminN8nDriftStrip() {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/system-health', { cache: 'no-store' });
      if (!res.ok) {
        setLoadState({ status: 'error', message: 'Kunne ikke laste n8n-status.' });
        return;
      }
      setLoadState({ status: 'ready', data: (await res.json()) as SystemHealthSnapshot });
    } catch {
      setLoadState({ status: 'error', message: 'Kunne ikke laste n8n-status.' });
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  if (loadState.status !== 'ready') {
    return loadState.status === 'loading' ? (
      <p className="text-sm text-muted-foreground" role="status">
        Laster n8n-status …
      </p>
    ) : (
      <p className="text-sm text-destructive" role="alert">
        {loadState.message}
      </p>
    );
  }

  const n8n = loadState.data.n8n;

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <h2 className="text-sm font-semibold text-foreground">{N8N_HEALTH_TITLE}</h2>
      {n8n.status === 'ready' ? (
        <div className="mt-3 space-y-2">
          <p className="text-2xl font-semibold tabular-nums text-foreground">
            {formatCountWithCap(n8n.failedLast24Hours, n8n.failedCountCapped)}
          </p>
          <p className="text-sm text-muted-foreground">{n8nHealthMessage(n8n)}</p>
          {n8n.recentRuns.slice(0, 3).map((run) => (
            <p key={run.id} className="text-xs text-muted-foreground">
              {n8nStatusLabel(run.status)} · workflow {run.workflowId ?? '—'}
            </p>
          ))}
          <p className="text-xs text-muted-foreground">
            Sist oppdatert {formatSystemHealthUpdatedAt(loadState.data.updatedAt)}.
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{n8nHealthMessage(n8n)}</p>
      )}
    </section>
  );
}
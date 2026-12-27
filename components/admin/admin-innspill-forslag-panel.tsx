'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/dashboard/empty-state';
import { formatWhen } from '@/components/appens-fremtid/format';
import {
  siteFeedbackHasSuggestion,
  formatSuggestedCategory,
} from '@/lib/admin/site-feedback/suggestion-display';
import type { SiteFeedbackAdminRow, SiteFeedbackListResult } from '@/lib/admin/site-feedback/types';
import { siteFeedbackStatusLabel } from '@/lib/admin/site-feedback/constants';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

export function AdminInnspillForslagPanel() {
  const [items, setItems] = useState<SiteFeedbackAdminRow[]>([]);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      setError('');
      const params = new URLSearchParams({ page: '1', pageSize: '50', status: 'ny' });
      const res = await fetch(`/api/admin/innspill?${params.toString()}`);
      const data = (await res.json().catch(() => ({}))) as SiteFeedbackListResult & { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste forslag.');
        return;
      }
      const rows = (Array.isArray(data.items) ? data.items : []).filter((row) =>
        siteFeedbackHasSuggestion(row),
      );
      setItems(rows);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const patchStatus = (id: string, status: 'lest' | 'besvart') => {
    startTransition(async () => {
      setError('');
      const res = await fetch('/api/admin/innspill', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke oppdatere innspillet.');
        return;
      }
      load();
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Automatiske forslag til kategorisering og duplikatsjekk. Full liste finnes under{' '}
        <Link href={adminHubRoutes.innhold.henvendelser} className="font-medium text-brand hover:underline">
          Henvendelser
        </Link>
        .
      </p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {items.length === 0 && !pending ? (
        <EmptyState
          compact
          title="Ingen forslag å godkjenne"
          description="Når klassifisering foreslår kategori eller flagg på nye innspill, vises de her."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((row) => (
            <li key={row.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Lightbulb className="h-4 w-4 text-brand" aria-hidden />
                <span>{siteFeedbackStatusLabel(row.status)}</span>
                {row.created_at ? <span>· {formatWhen(row.created_at)}</span> : null}
              </div>
              <p className="mt-2 line-clamp-4 text-sm text-foreground">{row.message}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Forslag:{' '}
                {formatSuggestedCategory(row.suggested_category) ??
                  (row.suggested_spam ? 'Mulig spam' : null) ??
                  (row.suggested_privacy_flag ? 'Personvern' : null) ??
                  'Klassifisering'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={pending}
                  className={cn('min-h-11', VURDER_FOCUS_RING)}
                  onClick={() => patchStatus(row.id, 'besvart')}
                >
                  Godta forslag
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  className={cn('min-h-11', VURDER_FOCUS_RING)}
                  onClick={() => patchStatus(row.id, 'lest')}
                >
                  Forkast
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
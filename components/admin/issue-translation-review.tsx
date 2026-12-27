'use client';

import { PublicSiteLink } from '@/components/admin/public-site-link';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { Languages } from 'lucide-react';
import { formatWhen } from '@/components/appens-fremtid/format';
import { AdminMobileGodkjennAvvisBar } from '@/components/admin/admin-mobile-godkjenn-avvis-bar';
import { EmptyState } from '@/components/dashboard/empty-state';
import type { IssueTranslationAdminRow } from '@/lib/issue-translations/admin-service';
import { routes } from '@/lib/routes';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

const LANG_LABELS: Record<IssueTranslationAdminRow['lang'], string> = {
  nn: 'Nynorsk',
  en: 'Engelsk',
};

function itemKey(row: IssueTranslationAdminRow): string {
  return `${row.issueId}:${row.lang}`;
}

type IssueTranslationReviewProps = {
  apiBase?: string;
};

export function IssueTranslationReview({
  apiBase = '/api/admin/issue-translations',
}: IssueTranslationReviewProps) {
  const [items, setItems] = useState<IssueTranslationAdminRow[]>([]);
  const [reviewedKeys, setReviewedKeys] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState('');
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const visibleItems = items.filter((row) => !reviewedKeys.has(itemKey(row)));

  const load = useCallback(() => {
    startTransition(async () => {
      setError('');
      const res = await fetch(apiBase);
      const data = (await res.json().catch(() => ({}))) as {
        items?: IssueTranslationAdminRow[];
        error?: string;
      };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste oversettelser.');
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
    });
  }, [apiBase]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setFocusedKey((current) => {
      const visible = items.filter((row) => !reviewedKeys.has(itemKey(row)));
      if (current && visible.some((row) => itemKey(row) === current)) return current;
      return visible[0] ? itemKey(visible[0]) : null;
    });
  }, [items, reviewedKeys]);

  const markReviewed = (key: string) => {
    setReviewedKeys((current) => {
      const next = new Set(current);
      next.add(key);
      return next;
    });
  };

  const focusedItem = focusedKey
    ? visibleItems.find((row) => itemKey(row) === focusedKey) ?? null
    : null;

  return (
    <div className="space-y-4" data-testid="admin-oversettelser-review">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Languages className="h-5 w-5 text-brand" aria-hidden />
          Maskinoversettelser
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Stikkprøve av oversettelser lagret fra lokale jobber. Vises ikke offentlig ennå.
        </p>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {visibleItems.length === 0 && !pending ? (
        <EmptyState
          compact
          title="Ingen oversettelser"
          description="Når jobber skriver oversettelser til databasen, vises de her."
        />
      ) : (
        <ul className="space-y-3">
          {visibleItems.map((item) => {
            const key = itemKey(item);
            const isFocused = key === focusedKey;
            return (
              <li
                key={key}
                data-testid={isFocused ? 'admin-oversettelser-focused' : undefined}
                className={cn(
                  'rounded-xl border border-border bg-card p-4 shadow-sm',
                  isFocused && 'ring-2 ring-brand/30',
                )}
              >
                <button
                  type="button"
                  className={cn(
                    'w-full text-left md:pointer-events-none md:cursor-default',
                    VURDER_FOCUS_RING,
                  )}
                  onClick={() => setFocusedKey(key)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                      Maskinoversatt
                    </span>
                    <span className="text-sm text-muted-foreground">{LANG_LABELS[item.lang]}</span>
                    {item.updatedAt ? (
                      <span className="text-sm text-muted-foreground">{formatWhen(item.updatedAt)}</span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm font-medium text-foreground">
                    <PublicSiteLink
                      href={routes.sak(item.issueId)}
                      className="min-h-11 underline-offset-4 hover:underline"
                    >
                      {item.issueTitle ?? item.issueId}
                    </PublicSiteLink>
                  </p>
                </button>
                {item.title ? (
                  <p className="mt-2 text-sm text-foreground">
                    <span className="text-muted-foreground">Tittel: </span>
                    {item.title}
                  </p>
                ) : null}
                {item.summary ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{item.summary}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {focusedItem ? (
        <AdminMobileGodkjennAvvisBar
          disabled={pending}
          onGodkjenn={() => markReviewed(itemKey(focusedItem))}
          onAvvis={() => markReviewed(itemKey(focusedItem))}
        />
      ) : null}
    </div>
  );
}
'use client';

import { PublicSiteLink } from '@/components/admin/public-site-link';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { Languages } from 'lucide-react';
import { formatWhen } from '@/components/appens-fremtid/format';
import { AdminMobileDraftActions } from '@/components/admin/admin-mobile-draft-actions';
import { EmptyState } from '@/components/dashboard/empty-state';
import type { IssueTranslationAdminRow } from '@/lib/issue-translations/admin-service';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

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
  const [error, setError] = useState('');
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const visibleItems = useMemo(
    () => items.filter((row) => !row.published),
    [items],
  );

  const resolvedFocusedKey = useMemo(() => {
    if (focusedKey && visibleItems.some((row) => itemKey(row) === focusedKey)) {
      return focusedKey;
    }
    return visibleItems[0] ? itemKey(visibleItems[0]) : null;
  }, [focusedKey, visibleItems]);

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

  const publishFocused = (row: IssueTranslationAdminRow) => {
    startTransition(async () => {
      setError('');
      const res = await fetch(apiBase, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          issueId: row.issueId,
          lang: row.lang,
          published: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke godkjenne oversettelsen.');
        return;
      }
      load();
    });
  };

  const focusedItem = resolvedFocusedKey
    ? visibleItems.find((row) => itemKey(row) === resolvedFocusedKey) ?? null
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
            const isFocused = key === resolvedFocusedKey;
            return (
              <li
                key={key}
                data-testid={isFocused ? 'admin-oversettelser-focused' : undefined}
                className={cn(
                  'rounded-xl border border-border bg-card p-4 shadow-sm max-md:cursor-pointer',
                  isFocused && 'ring-2 ring-brand/30',
                )}
                onClick={() => setFocusedKey(key)}
              >
                <div className="md:pointer-events-none">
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
                      onClick={(event) => event.stopPropagation()}
                    >
                      {item.issueTitle ?? item.issueId}
                    </PublicSiteLink>
                  </p>
                </div>
                {item.title ? (
                  <p className="mt-2 text-sm text-foreground">
                    <span className="text-muted-foreground">Tittel: </span>
                    {item.title}
                  </p>
                ) : null}
                {item.summary ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{item.summary}</p>
                ) : null}
                <div className="mt-4 hidden md:block" onClick={(event) => event.stopPropagation()}>
                  <button
                    type="button"
                    disabled={pending || item.published}
                    onClick={() => publishFocused(item)}
                    className={cn(buttonVariants({ variant: 'default' }), 'min-h-11')}
                  >
                    Godkjenn oversettelse
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {focusedItem ? (
        <AdminMobileDraftActions>
          <button
            type="button"
            disabled={pending || focusedItem.published}
            onClick={() => publishFocused(focusedItem)}
            className={cn(
              buttonVariants({ variant: 'default' }),
              'min-h-11 w-full justify-center',
            )}
          >
            Godkjenn oversettelse
          </button>
        </AdminMobileDraftActions>
      ) : null}
    </div>
  );
}
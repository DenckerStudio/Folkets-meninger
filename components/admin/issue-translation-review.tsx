'use client';

import Link from 'next/link';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { Languages } from 'lucide-react';
import { formatWhen } from '@/components/appens-fremtid/format';
import { EmptyState } from '@/components/dashboard/empty-state';
import type { IssueTranslationAdminRow } from '@/lib/issue-translations/admin-service';
import { routes } from '@/lib/routes';

const LANG_LABELS: Record<IssueTranslationAdminRow['lang'], string> = {
  nn: 'Nynorsk',
  en: 'Engelsk',
};

export function IssueTranslationReview() {
  const [items, setItems] = useState<IssueTranslationAdminRow[]>([]);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      setError('');
      const res = await fetch('/api/admin/issue-translations');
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
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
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

      {items.length === 0 && !pending ? (
        <EmptyState
          compact
          title="Ingen oversettelser"
          description="Når jobber skriver oversettelser til databasen, vises de her."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={`${item.issueId}-${item.lang}`}
              className="rounded-xl border border-border bg-card p-4 shadow-sm"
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
          ))}
        </ul>
      )}
    </div>
  );
}
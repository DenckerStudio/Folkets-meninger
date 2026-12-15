'use client';

import Link from 'next/link';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { AlertTriangle, FileText } from 'lucide-react';
import { formatWhen } from '@/components/appens-fremtid/format';
import { EmptyState } from '@/components/dashboard/empty-state';
import type { IssueContentDraftAdminRow } from '@/lib/issue-content-drafts/admin-service';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

function boolLabel(value: boolean | null): string {
  if (value === true) return 'Ja';
  if (value === false) return 'Nei';
  return '—';
}

export function IssueContentDraftReview() {
  const [items, setItems] = useState<IssueContentDraftAdminRow[]>([]);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      setError('');
      const res = await fetch('/api/admin/issue-content-drafts');
      const data = (await res.json().catch(() => ({}))) as {
        items?: IssueContentDraftAdminRow[];
        error?: string;
      };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste sak-utkast.');
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const togglePublished = (issueId: string, published: boolean) => {
    startTransition(async () => {
      setError('');
      const res = await fetch('/api/admin/issue-content-drafts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issueId, published }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke oppdatere publisering.');
        return;
      }
      load();
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <AlertTriangle className="h-5 w-5 text-brand" aria-hidden />
          Sak-utkast
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Saker flagget for kvalitet eller nøytralitet. SEO-beskrivelsen publiseres først når du slår
          på bryteren.
        </p>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {items.length === 0 && !pending ? (
        <EmptyState
          compact
          title="Ingen flaggede saker"
          description="Når en lokal modelljobb flagger en sak, vises den her."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.issueId} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  <PublicSiteLink
                    href={routes.sak(item.issueId)}
                    className="min-h-11 underline-offset-4 hover:underline"
                  >
                    {item.issueTitle ?? item.issueId}
                  </PublicSiteLink>
                </p>
                {item.updatedAt ? (
                  <span className="text-sm text-muted-foreground">{formatWhen(item.updatedAt)}</span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Sak-id:{' '}
                <Link
                  href={routes.adminSakPoll(item.issueId)}
                  className="text-foreground underline-offset-4 hover:underline"
                >
                  {item.issueId}
                </Link>
              </p>

              {item.qualityFlag ? (
                <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-foreground">
                  <p className="font-medium text-amber-950 dark:text-amber-100">Kvalitet</p>
                  {item.qualityReason ? (
                    <p className="mt-1 text-pretty">{item.qualityReason}</p>
                  ) : null}
                </div>
              ) : null}

              {item.neutralityFlag ? (
                <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-foreground">
                  <p className="font-medium text-amber-950 dark:text-amber-100">Nøytralitet</p>
                  {item.neutralityReason ? (
                    <p className="mt-1 text-pretty">{item.neutralityReason}</p>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-4 space-y-2 rounded-lg border border-dashed border-border bg-muted/30 p-3 text-sm text-foreground">
                <p className="flex items-center gap-2 font-medium text-foreground">
                  <FileText className="h-4 w-4 text-muted-foreground" aria-hidden />
                  Utkast
                </p>
                {item.tags?.length ? (
                  <p>
                    <span className="text-muted-foreground">Tagger: </span>
                    {item.tags.join(', ')}
                  </p>
                ) : null}
                {item.similarIssueIds?.length ? (
                  <p>
                    <span className="text-muted-foreground">Lignende saker: </span>
                    {item.similarIssueIds.map((similarId, index) => (
                      <span key={similarId}>
                        {index > 0 ? ', ' : null}
                        <PublicSiteLink
                          href={routes.sak(similarId)}
                          className="underline-offset-4 hover:underline"
                        >
                          {similarId}
                        </PublicSiteLink>
                      </span>
                    ))}
                  </p>
                ) : null}
                {item.seoDescription ? (
                  <p className="text-pretty">
                    <span className="text-muted-foreground">SEO-beskrivelse: </span>
                    {item.seoDescription}
                  </p>
                ) : (
                  <p className="text-muted-foreground">Ingen SEO-beskrivelse ennå.</p>
                )}
              </div>

              <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 rounded border-border"
                  checked={item.published}
                  disabled={pending || !item.seoDescription}
                  onChange={(event) => togglePublished(item.issueId, event.target.checked)}
                />
                <span>Publiser SEO-beskrivelse på sakssiden</span>
              </label>
              {!item.seoDescription ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Legg inn SEO-utkast via jobben før publisering er mulig.
                </p>
              ) : null}
              {item.publishedAt ? (
                <p className={cn('mt-1 text-sm text-muted-foreground')}>
                  Publisert {formatWhen(item.publishedAt)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
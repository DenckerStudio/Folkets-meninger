'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { ContentFeedbackPanel } from '@/components/admin/content-feedback-panel';
import { DraftExpiryBadge } from '@/components/admin/draft-expiry-badge';
import { EmptyState } from '@/components/dashboard/empty-state';
import { formatMediumDateTime } from '@/lib/format/date';
import { aboutBlogCategoryMatches } from '@/lib/admin/hub-routes';
import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { formatBlogReviewState } from '@/lib/admin/blog-review-labels';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type DraftsResponse = {
  drafts?: BlogDraftReviewItem[];
  cmsConfigured?: boolean;
  editEnabled?: boolean;
};

/** Viser kun Payload-utkast i kategorien om-folkets-meninger (n8n / godkjenningskø). */
export function AboutBlogDraftInboxPanel() {
  const [drafts, setDrafts] = useState<BlogDraftReviewItem[]>([]);
  const [cmsConfigured, setCmsConfigured] = useState(true);
  const [error, setError] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [initialLoad, setInitialLoad] = useState(true);

  const load = () => {
    startTransition(async () => {
      setError('');
      try {
        const res = await fetch('/api/admin/blog-drafts?queue=pending');
        const json = (await res.json()) as DraftsResponse & { error?: string };
        if (!res.ok) {
          setDrafts([]);
          setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste utkast.');
          return;
        }
        const filtered = (json.drafts ?? []).filter((row) =>
          aboutBlogCategoryMatches(row.categorySlug),
        );
        setDrafts(filtered);
        setCmsConfigured(json.cmsConfigured !== false);
      } catch {
        setDrafts([]);
        setError('Kunne ikke laste utkast.');
      } finally {
        setInitialLoad(false);
      }
    });
  };

  useEffect(() => {
    load();
  }, []);

  const activeDraft = useMemo(
    () => drafts.find((row) => row.id === activeId) ?? null,
    [activeId, drafts],
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Utkast om tjenesten som er klare til vurdering. For å lage nye vinkler og vise forslag, bruk{' '}
        <Link href={adminHubRoutes.innhold.blogg} className="font-medium text-brand hover:underline">
          Blogg
        </Link>
        .
      </p>
      {!cmsConfigured ? (
        <EmptyState
          title="Blogg er ikke tilgjengelig"
          description="Bloggsystemet er ikke koblet til ennå."
          className="py-8"
        />
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {initialLoad ? (
        <p className="text-sm text-muted-foreground" aria-busy="true">
          Laster utkast…
        </p>
      ) : null}
      {!initialLoad && !error && cmsConfigured && drafts.length === 0 ? (
        <EmptyState
          title="Ingen utkast i køen"
          description="Når n8n eller redaksjon legger inn utkast om Folkets Meninger, vises de her."
          className="py-8"
        />
      ) : null}
      <ul className="space-y-3">
        {drafts.map((draft) => (
          <li key={draft.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Om Folkets Meninger
                </p>
                <p className="mt-1 font-medium text-foreground">{draft.title}</p>
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{draft.excerpt}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {formatBlogReviewState(draft.reviewState) ?? 'Utkast'}
                  {draft.updatedAt ? ` · ${formatMediumDateTime(draft.updatedAt)}` : ''}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <DraftExpiryBadge
                  clock={{
                    createdAt: draft.createdAt ?? draft.updatedAt,
                    restoredAt: draft.restoredAt,
                  }}
                />
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setActiveId(draft.id)}
                  className={cn(
                    'inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
                    VURDER_FOCUS_RING,
                  )}
                >
                  Publiser / forkast
                </button>
                {draft.payloadAdminUrl ? (
                  <a
                    href={draft.payloadAdminUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      'inline-flex min-h-11 items-center justify-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground',
                      VURDER_FOCUS_RING,
                    )}
                  >
                    Rediger i Payload
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                ) : null}
              </div>
            </div>
            {activeDraft?.id === draft.id ? (
              <ContentFeedbackPanel
                key={draft.id}
                className="mt-4"
                contentType="blog_post"
                contentId={draft.id}
                contentSubjectTitle={draft.title}
                title="Vurder utkast"
                description="Godkjenn for publisering eller forkast utkastet."
                onSkip={() => setActiveId(null)}
                onSaved={() => {
                  setActiveId(null);
                  load();
                }}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
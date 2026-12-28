'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { BlogDraftEditPanel } from '@/components/admin/blog-draft-edit-panel';
import { ContentFeedbackPanel } from '@/components/admin/content-feedback-panel';
import { DraftExpiryBadge } from '@/components/admin/draft-expiry-badge';
import {
  DraftReviewQueueToggle,
  type DraftReviewQueue,
} from '@/components/admin/draft-review-queue-toggle';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { Checkbox } from '@/components/ui/checkbox';
import { formatMediumDateTime } from '@/lib/format/date';
import type { BlogDraftEditSaved } from '@/lib/admin/blog-draft-edit';
import {
  BLOG_DRAFT_SAVE_SUCCESS_MESSAGE,
  clearDraftSaveSuccess,
  isDraftSaveSuccessVisible,
  markDraftSaveSuccessVisible,
  nextEditEnabledState,
} from '@/lib/admin/blog-draft-edit-panel-state';
import { blogArgumentMapWeekLabel } from '@/lib/blog/argument-map';
import { formatBlogReviewState } from '@/lib/admin/blog-review-labels';
import {
  blogDraftReviewItemForReopen,
  mergeBlogDraftReviewItemAfterEdit,
  type BlogDraftReviewItem,
} from '@/lib/admin/blog-review';
import { DRAFT_RESTORE_SUCCESS_MESSAGE } from '@/lib/admin/draft-expiry';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type DraftsResponse = {
  drafts?: BlogDraftReviewItem[];
  cmsConfigured?: boolean;
  editEnabled?: boolean;
  sort?: 'interest' | '-updatedAt';
  blogPostsTodayOslo?: number;
};

function DraftListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Laster bloggutkast">
      {[0, 1, 2].map((key) => (
        <div key={key} className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <div className="h-5 w-3/4 max-w-md animate-pulse rounded bg-muted/60" />
          <div className="h-4 w-full animate-pulse rounded bg-muted/40" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted/30" />
        </div>
      ))}
    </div>
  );
}

type BlogDraftReviewProps = {
  /** Ekskluder utkast i denne Payload-kategorien (f.eks. om-folkets-meninger). */
  excludeCategorySlug?: string | null;
};

export function BlogDraftReview({ excludeCategorySlug }: BlogDraftReviewProps = {}) {
  const [queue, setQueue] = useState<DraftReviewQueue>('pending');
  const [includeAvvist, setIncludeAvvist] = useState(false);
  const [drafts, setDrafts] = useState<BlogDraftReviewItem[]>([]);
  const [cmsConfigured, setCmsConfigured] = useState(true);
  const [editEnabled, setEditEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [restoreSuccess, setRestoreSuccess] = useState('');
  const [saveSuccessUntilByDraftId, setSaveSuccessUntilByDraftId] = useState<Record<string, number>>(
    {},
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [initialLoad, setInitialLoad] = useState(true);
  const [, setSaveSuccessTick] = useState(0);
  const [sort, setSort] = useState<'interest' | '-updatedAt'>('interest');
  const [blogPostsTodayOslo, setBlogPostsTodayOslo] = useState(0);

  const loadDrafts = () => {
    startTransition(async () => {
      setError('');
      try {
        const params = new URLSearchParams();
        params.set('queue', queue === 'expired' ? 'expired' : 'pending');
        if (includeAvvist) params.set('vis_avviste', '1');
        if (queue === 'pending' && sort === '-updatedAt') params.set('sort', '-updatedAt');
        const res = await fetch(`/api/admin/blog-drafts?${params.toString()}`);
        const json = (await res.json()) as DraftsResponse & { error?: string };
        if (!res.ok) {
          setDrafts([]);
          setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste utkast.');
          return;
        }
        const rows = json.drafts ?? [];
        setDrafts(
          excludeCategorySlug
            ? rows.filter((row) => row.categorySlug !== excludeCategorySlug)
            : rows,
        );
        setCmsConfigured(json.cmsConfigured !== false);
        setEditEnabled((prev) => nextEditEnabledState(prev, json.editEnabled));
        setBlogPostsTodayOslo(json.blogPostsTodayOslo ?? 0);
      } catch {
        setDrafts([]);
        setError('Kunne ikke laste utkast.');
      } finally {
        setInitialLoad(false);
      }
    });
  };

  useEffect(() => {
    loadDrafts();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when queue changes
  }, [queue, includeAvvist, sort]);

  useEffect(() => {
    const hasVisible = Object.values(saveSuccessUntilByDraftId).some((until) => until > Date.now());
    if (!hasVisible) return;
    const timer = window.setInterval(() => {
      setSaveSuccessTick((tick) => tick + 1);
    }, 500);
    return () => window.clearInterval(timer);
  }, [saveSuccessUntilByDraftId]);

  const handleDraftSaved = (saved: BlogDraftEditSaved) => {
    setDrafts((current) => mergeBlogDraftReviewItemAfterEdit(current, saved));
    setSaveSuccessUntilByDraftId((current) => markDraftSaveSuccessVisible(current, saved.id));
    loadDrafts();
  };

  const clearSaveSuccessForDraft = (draftId: string) => {
    setSaveSuccessUntilByDraftId((current) => clearDraftSaveSuccess(current, draftId));
  };

  const restoreDraft = (id: string) => {
    startTransition(async () => {
      setError('');
      setRestoreSuccess('');
      const res = await fetch('/api/admin/blog-drafts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'restore' }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(typeof data.error === 'string' ? data.error : 'Gjenoppretting feilet.');
        return;
      }
      setRestoreSuccess(DRAFT_RESTORE_SUCCESS_MESSAGE);
      setDrafts((current) => current.filter((row) => row.id !== id));
    });
  };

  const openEdit = (draft: BlogDraftReviewItem) => {
    setActiveId(null);
    setEditingId(draft.id);
  };

  const activeDraft = activeId ? blogDraftReviewItemForReopen(drafts, activeId) : null;

  return (
    <div className="min-w-0 space-y-4">
      <DraftReviewQueueToggle queue={queue} onQueueChange={setQueue} className="max-w-md" />
      {queue === 'pending' ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sorter utkast">
          <button
            type="button"
            aria-pressed={sort === 'interest'}
            onClick={() => setSort('interest')}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-sm font-medium',
              VURDER_FOCUS_RING,
              sort === 'interest'
                ? 'border-brand bg-brand/15 text-brand'
                : 'border-border text-muted-foreground hover:bg-muted/50',
            )}
          >
            Høyest interesse først
          </button>
          <button
            type="button"
            aria-pressed={sort === '-updatedAt'}
            onClick={() => setSort('-updatedAt')}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-sm font-medium',
              VURDER_FOCUS_RING,
              sort === '-updatedAt'
                ? 'border-brand bg-brand/15 text-brand'
                : 'border-border text-muted-foreground hover:bg-muted/50',
            )}
          >
            Nyeste først
          </button>
        </div>
      ) : null}
      <div className="flex min-h-11 items-center gap-2">
        <Checkbox
          id="blog-draft-vis-avviste"
          checked={includeAvvist}
          onCheckedChange={(checked) => setIncludeAvvist(checked === true)}
        />
        <label htmlFor="blog-draft-vis-avviste" className="text-sm font-normal text-muted-foreground">
          Vis avviste
        </label>
      </div>
      <p className="text-sm text-muted-foreground">
        {queue === 'pending'
          ? 'Utkast som venter på vurdering før de kan publiseres i bloggen. Utkast utløper etter 72 timer.'
          : 'Utløpte bloggutkast kan gjenopprettes til vurderingskøen.'}
      </p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {restoreSuccess ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
          {restoreSuccess}
        </p>
      ) : null}
      {initialLoad ? <DraftListSkeleton /> : null}
      {!initialLoad && !error && cmsConfigured && drafts.length === 0 ? (
        <EmptyState
          title={queue === 'expired' ? 'Ingen utløpte utkast' : 'Ingen utkast til vurdering'}
          description={
            queue === 'expired'
              ? 'Utløpte bloggutkast vises her.'
              : 'Når nye bloggutkast er klare til vurdering, vises de her.'
          }
          className="py-8"
        />
      ) : null}
      <ul className="space-y-3">
        {drafts.map((draft) => (
          <li key={draft.id} className="min-w-0 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tittel</p>
                <p className="mt-1 font-medium break-words text-foreground">{draft.title}</p>
                <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Beskrivelse
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm break-words text-muted-foreground">
                  {draft.excerpt?.trim() || 'Ingen beskrivelse er lagret for dette utkastet.'}
                </p>
                {draft.factReceipt ? (
                  <SurfaceCard className="mt-3 p-3 text-sm" padded={false}>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Faktakvittering (internt)
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-foreground">
                      {draft.factReceipt}
                    </p>
                  </SurfaceCard>
                ) : null}
                {typeof draft.interestScore === 'number' ? (
                  <p className="mt-3 text-sm text-foreground">
                    <span className="inline-flex min-h-8 items-center rounded-full bg-brand/15 px-3 py-1 text-xs font-semibold text-brand">
                      Interesse {draft.interestScore}/100
                    </span>
                    {draft.interestRationale ? (
                      <span className="mt-2 block text-xs text-muted-foreground">
                        {draft.interestRationale}
                      </span>
                    ) : null}
                  </p>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">
                  {formatBlogReviewState(draft.reviewState) ?? 'Utkast'}
                  {queue === 'expired' && draft.expiredAt
                    ? ` · Utløpt ${formatMediumDateTime(draft.expiredAt)}`
                    : draft.updatedAt
                      ? ` · Oppdatert ${formatMediumDateTime(draft.updatedAt)}`
                      : ''}
                </p>
              </div>
              <div className="flex w-full min-w-0 flex-col items-stretch gap-2 lg:w-auto lg:max-w-full lg:items-end">
                {queue === 'pending' ? (
                  <DraftExpiryBadge
                    clock={{
                      createdAt: draft.createdAt ?? draft.updatedAt,
                      restoredAt: draft.restoredAt,
                    }}
                    className="self-start lg:self-end"
                  />
                ) : null}
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:justify-end">
                  {queue === 'pending' && editEnabled ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => openEdit(draft)}
                      className={cn(
                        'inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted/50 disabled:opacity-50 sm:w-auto',
                        VURDER_FOCUS_RING,
                      )}
                    >
                      Rediger her
                    </button>
                  ) : null}
                  {queue === 'pending' ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setEditingId(null);
                        setActiveId(draft.id);
                      }}
                      className={cn(
                        'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50 sm:w-auto',
                        VURDER_FOCUS_RING,
                      )}
                    >
                      Vurder
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => restoreDraft(draft.id)}
                      className={cn(
                        'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50 sm:w-auto',
                        VURDER_FOCUS_RING,
                      )}
                    >
                      Gjenopprett
                    </button>
                  )}
                  {draft.payloadAdminUrl ? (
                    <a
                      href={draft.payloadAdminUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        'inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline sm:w-auto',
                        VURDER_FOCUS_RING,
                      )}
                    >
                      Åpne i Payload
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
            {isDraftSaveSuccessVisible(saveSuccessUntilByDraftId, draft.id) ? (
              <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-400" role="status">
                {BLOG_DRAFT_SAVE_SUCCESS_MESSAGE}
              </p>
            ) : null}
            {draft.argumentMap ? (
              <details className="mt-3 rounded-xl border border-border bg-muted/20 p-3 text-sm">
                <summary className="cursor-pointer font-medium text-foreground">
                  Argumentkart ({draft.argumentMap.theme} ·{' '}
                  {blogArgumentMapWeekLabel(draft.argumentMap.week_start)})
                </summary>
                <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs text-muted-foreground">
                  {JSON.stringify(draft.argumentMap, null, 2)}
                </pre>
              </details>
            ) : null}
            {editingId === draft.id ? (
              <BlogDraftEditPanel
                key={`${draft.id}:${draft.updatedAt ?? '0'}`}
                draft={{
                  id: draft.id,
                  title: draft.title,
                  excerpt: draft.excerpt,
                  bodyMarkdown: draft.bodyMarkdown,
                  sources: draft.sources,
                  updatedAt: draft.updatedAt,
                }}
                onUserEdit={() => clearSaveSuccessForDraft(draft.id)}
                onCancel={() => {
                  clearSaveSuccessForDraft(draft.id);
                  setEditingId(null);
                }}
                onSaved={handleDraftSaved}
              />
            ) : null}
            {activeDraft?.id === draft.id ? (
              <ContentFeedbackPanel
                key={draft.id}
                className="mt-4"
                contentType="blog_post"
                contentId={draft.id}
                contentSubjectTitle={draft.title}
                title="Vurder blogginnlegg"
                description="Hva fungerte med utkastet, og hva bør justeres før publisering?"
                blogPostsTodayOslo={blogPostsTodayOslo}
                onQueueRefresh={loadDrafts}
                onSkip={() => {
                  loadDrafts();
                  setActiveId(null);
                }}
                onSaved={() => {
                  loadDrafts();
                  setActiveId(null);
                }}
              />
            ) : null}
          </li>
        ))}
      </ul>
      <Link
        href="/blogg"
        className={cn(
          'inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline',
          VURDER_FOCUS_RING,
        )}
      >
        Offentlig blogg
      </Link>
    </div>
  );
}

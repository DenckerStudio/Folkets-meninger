'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import {
  isDebateSummaryOpinionDraftKind,
  type DebateSummaryDraftKind,
  type DebateSummaryPackageRow,
} from '@/lib/admin/research/debate-summary-drafts';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { routes } from '@/lib/routes';
import { MarkdownLite } from '@/components/admin/app-future/markdown-lite';
import { ResearchMagicCard } from '@/components/admin/motion/magic-card';

type Props = {
  initialPackages: DebateSummaryPackageRow[];
  tableMissing: boolean;
  filterTopicId?: string | null;
};

function debateReviewStatusLabel(status: DebateSummaryPackageRow['drafts'][number]['review_status']): string {
  switch (status) {
    case 'draft':
      return 'Utkast';
    case 'discarded':
      return 'Forkastet';
    case 'approved':
      return 'Godkjent';
    case 'published':
      return 'Publisert';
    default: {
      const _never: never = status;
      return _never;
    }
  }
}

function opinionDraftHeading(kind: DebateSummaryDraftKind): string {
  if (kind === 'folkets_mening_for') return 'Folkets mening — for';
  if (kind === 'folkets_mening_imot') return 'Folkets mening — mot';
  return 'Folkets mening (system)';
}

function packageTitle(pkg: DebateSummaryPackageRow): string {
  return (
    pkg.topic_title?.trim() ||
    pkg.signal_title?.trim() ||
    `Tema ${pkg.research_topic_id ?? pkg.reddit_signal_id ?? pkg.id}`
  );
}

export function DebateSummaryDraftsClient({ initialPackages, tableMissing, filterTopicId }: Props) {
  const [packages, setPackages] = useState(initialPackages);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const grouped = useMemo(() => packages, [packages]);

  const runAction = useCallback(
    async (draftId: string, body: Record<string, unknown>) => {
      setBusyId(draftId);
      setMessage(null);
      try {
        const res = await fetch(`/api/admin/research/debate-summary-drafts/${draftId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          setMessage(json.error ?? 'Noe gikk galt');
          return;
        }
        setPackages((prev) =>
          prev.map((pkg) => ({
            ...pkg,
            drafts: pkg.drafts.map((draft) => {
              if (draft.id !== draftId) return draft;
              if (body.action === 'discard') {
                return { ...draft, review_status: 'discarded' };
              }
              if (body.action === 'approve_blog') {
                return { ...draft, review_status: 'approved' };
              }
              if (body.action === 'publish_opinion') {
                return { ...draft, review_status: 'published', published: true };
              }
              if (body.action === 'sak_link') {
                return {
                  ...draft,
                  sak_link_status: body.decision as 'accepted' | 'rejected',
                  accepted_issue_id:
                    body.decision === 'accepted' && typeof body.issue_id === 'string'
                      ? body.issue_id
                      : null,
                };
              }
              return draft;
            }),
          })),
        );
        setMessage('Lagret');
      } finally {
        setBusyId(null);
      }
    },
    [],
  );

  if (tableMissing) {
    return (
      <p className="text-sm text-muted-foreground">
        Debattutkast-tabellene er ikke tilgjengelige i dette miljøet ennå (migrasjon ikke kjørt).
      </p>
    );
  }

  return (
    <div className="space-y-8" lang="nb-NO">
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}

      {grouped.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ingen debattutkast ennå.</p>
      ) : null}

      {grouped.map((pkg) => (
        <ResearchMagicCard key={pkg.id} className="rounded-2xl border border-border bg-card p-4 md:p-6">
          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">{packageTitle(pkg)}</h2>
              <p className="text-sm text-muted-foreground">
                Periode {pkg.period_start} – {pkg.period_end}
              </p>
              {pkg.research_topic_id ? (
                <Link
                  href={routes.adminResearchTopic(pkg.research_topic_id)}
                  className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
                >
                  Åpne research-tema
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {pkg.drafts.map((draft) => {
              const busy = busyId === draft.id;
              const suggested = Array.isArray(draft.suggested_saker)
                ? (draft.suggested_saker as Array<Record<string, unknown>>)
                : [];

              return (
                <article
                  key={draft.id}
                  className="rounded-xl border border-border bg-background/60 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-foreground">
                      {draft.draft_kind === 'blog'
                        ? 'Bloggforslag'
                        : isDebateSummaryOpinionDraftKind(draft.draft_kind)
                          ? opinionDraftHeading(draft.draft_kind)
                          : 'Foreslått sakskobling'}
                    </h3>
                    <span className="inline-flex min-h-6 items-center rounded-full bg-muted px-2 text-xs font-medium text-foreground">
                      {debateReviewStatusLabel(draft.review_status)}
                    </span>
                    {isDebateSummaryOpinionDraftKind(draft.draft_kind) ? (
                      <span className="inline-flex min-h-6 items-center rounded-full border border-border px-2 text-xs font-semibold uppercase tracking-wide text-foreground">
                        Systemgenerert
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{draft.source_label}</p>

                  {draft.title ? (
                    <p className="mt-3 text-sm font-medium text-foreground">{draft.title}</p>
                  ) : null}
                  {draft.excerpt ? (
                    <p className="mt-2 text-sm text-muted-foreground">{draft.excerpt}</p>
                  ) : null}
                  {draft.body_md ? (
                    <MarkdownLite
                      source={draft.body_md}
                      className="mt-3 line-clamp-[14] text-sm text-foreground [&_h3]:text-sm"
                    />
                  ) : null}

                  {draft.draft_kind === 'sak_kobling' ? (
                    <ul className="mt-3 space-y-2">
                      {suggested.map((row) => {
                        const issueId = String(row.issue_id ?? '');
                        const title = String(row.title ?? issueId);
                        const score = row.score;
                        return (
                          <li
                            key={issueId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                          >
                            <span>
                              {title}{' '}
                              <span className="text-xs text-muted-foreground">({issueId})</span>
                            </span>
                            {typeof score === 'number' ? (
                              <span className="text-xs tabular-nums text-muted-foreground">
                                score {score}
                              </span>
                            ) : null}
                            <button
                              type="button"
                              disabled={busy || draft.sak_link_status !== 'pending'}
                              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'min-h-11')}
                              onClick={() =>
                                runAction(draft.id, { action: 'sak_link', decision: 'accepted', issue_id: issueId })
                              }
                            >
                              Godta kobling
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {draft.draft_kind === 'blog' && draft.review_status === 'draft' ? (
                      <button
                        type="button"
                        disabled={busy}
                        className={cn(buttonVariants({ size: 'sm' }), 'min-h-11')}
                        onClick={() => runAction(draft.id, { action: 'approve_blog' })}
                      >
                        {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                        Godkjenn bloggutkast
                      </button>
                    ) : null}
                    {isDebateSummaryOpinionDraftKind(draft.draft_kind) &&
                    draft.review_status === 'draft' &&
                    !draft.published ? (
                      <button
                        type="button"
                        disabled={busy}
                        className={cn(buttonVariants({ size: 'sm' }), 'min-h-11')}
                        onClick={() => runAction(draft.id, { action: 'publish_opinion' })}
                      >
                        Godkjenn til publisering
                      </button>
                    ) : null}
                    {draft.draft_kind === 'sak_kobling' && draft.sak_link_status === 'pending' ? (
                      <button
                        type="button"
                        disabled={busy}
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'min-h-11')}
                        onClick={() => runAction(draft.id, { action: 'sak_link', decision: 'rejected' })}
                      >
                        Avvis sakskobling
                      </button>
                    ) : null}
                    {draft.review_status === 'draft' ? (
                      <button
                        type="button"
                        disabled={busy}
                        className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'min-h-11')}
                        onClick={() => runAction(draft.id, { action: 'discard' })}
                      >
                        Forkast
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </ResearchMagicCard>
      ))}

      {filterTopicId ? null : (
        <p className="text-sm text-muted-foreground">
          Utkast grupperes per tema/periode. Kilde: Oppsummert fra debatt på nett.
        </p>
      )}
    </div>
  );
}
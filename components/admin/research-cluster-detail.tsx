'use client';

import Link from 'next/link';
import { ResearchBriefStatusBadge } from '@/components/admin/research-brief-status-badge';
import { ResearchRowActions } from '@/components/admin/research-row-actions';
import { formatOppfangetDateTime } from '@/components/admin/oppfanget-row-views';
import { formatOppfangetSourcePublisher } from '@/lib/admin/oppfanget/source-display';
import type { OppfangetClusterRow } from '@/lib/admin/oppfanget/types';
import { formatResearchBriefError } from '@/lib/admin/research/error-messages';
import {
  RESEARCH_KIND_LABELS,
  researchBriefOutputLink,
} from '@/lib/admin/research/labels';
import { ResearchMoreSourcesPanel } from '@/components/admin/research-more-sources-panel';
import { ResearchTopicUseFindingButton } from '@/components/admin/research-topic-use-finding-button';
import type { ResearchTopicSnapshot } from '@/lib/admin/research/topic-types';
import type { ResearchBriefRow, ResearchPerspective } from '@/lib/admin/research/types';
import type { ResearchBriefsByKind } from '@/lib/admin/research/service';
import { UserAnnotatableText } from '@/components/user-annotations/user-annotatable-text';
import { useUserAnnotations } from '@/components/user-annotations/user-annotation-context';
import { ResearchOppfangetClusterRelatedNav } from '@/components/admin/research-related-nav';
import { TopicAroundResearchPanel } from '@/components/search/topic-around-research-panel';

const STANCE_LABELS: Record<ResearchPerspective['stance'], string> = {
  for: 'For',
  mot: 'Mot',
  nøytral: 'Nøytral',
};

function briefsToByKind(briefs: ResearchBriefRow[]): ResearchBriefsByKind {
  const out: ResearchBriefsByKind = {};
  for (const brief of briefs) {
    const kind = brief.kind;
    if (!out[kind]) {
      out[kind] = {
        kind: brief.kind,
        status: brief.status,
        output_ref: brief.output_ref,
        request_id: brief.request_id,
        created_at: brief.created_at,
        updated_at: brief.updated_at,
      };
    }
  }
  return out;
}

export function ResearchClusterDetailView({
  row,
  briefs,
  adminUserId,
  topicSnapshot,
}: {
  row: OppfangetClusterRow;
  briefs: ResearchBriefRow[];
  adminUserId?: string;
  topicSnapshot?: ResearchTopicSnapshot | null;
}) {
  const latest = briefs[0] ?? null;
  const perspectives = latest?.perspectives ?? [];
  const byStance: Record<ResearchPerspective['stance'], ResearchPerspective[]> = {
    for: [],
    mot: [],
    nøytral: [],
  };
  for (const p of perspectives) {
    if (p.stance in byStance) byStance[p.stance].push(p);
  }

  const initialBriefsByKind = briefsToByKind(briefs);
  const annotationCtx = useUserAnnotations();

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold text-foreground">Tema-brief</h2>
        <div className="mt-3">
          <ResearchOppfangetClusterRelatedNav
            clusterId={row.id}
            researchTopicId={topicSnapshot?.topicId}
          />
        </div>
        <div className="mt-3 max-w-sm">
          <ResearchTopicUseFindingButton
            sourceKind="cluster"
            clusterId={row.id}
            title={row.title}
            initialSnapshot={topicSnapshot}
          />
        </div>
        {topicSnapshot?.topicId && topicSnapshot.status === 'done' ? (
          <div className="mt-4">
            <ResearchMoreSourcesPanel
              scope={{ kind: 'topic', topicId: topicSnapshot.topicId }}
            />
          </div>
        ) : null}
      </section>

      <TopicAroundResearchPanel clusterId={row.id} />

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold text-foreground">Handlinger</h2>
        <div className="mt-3 max-w-sm">
          <ResearchRowActions
            clusterId={row.id}
            variant="full"
            initialBriefsByKind={initialBriefsByKind}
          />
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-foreground">Alle kilder</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {row.sources.length === 0 ? (
            <li className="text-muted-foreground">Ingen kilder registrert.</li>
          ) : (
            row.sources.map((s) => (
              <li key={s.id} className="rounded-lg border border-border px-3 py-2">
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-brand hover:underline break-words"
                >
                  {s.title ?? formatOppfangetSourcePublisher(s)}
                </a>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatOppfangetSourcePublisher(s)}
                  {s.signalOnly ? ' · signal' : ''}
                </p>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Research-oppgaver</h2>
        {briefs.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ingen research-oppgaver ennå.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {briefs.map((brief) => {
              const link = researchBriefOutputLink(brief.kind, brief.output_ref, brief.status, {
                clusterId: row.id,
              });
              return (
                <li
                  key={brief.id}
                  className="rounded-lg border border-border bg-muted/20 px-3 py-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{RESEARCH_KIND_LABELS[brief.kind]}</p>
                    <ResearchBriefStatusBadge status={brief.status} kind={brief.kind} />
                  </div>
                  {brief.error ? (
                    <p className="mt-1 text-destructive">
                      {formatResearchBriefError(brief.error) ?? brief.error}
                    </p>
                  ) : null}
                  {link ? (
                    <Link href={link.href} className="mt-1 inline-block text-brand hover:underline">
                      {link.label}
                    </Link>
                  ) : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    Opprettet {formatOppfangetDateTime(brief.created_at)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {latest?.summary ? (
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold text-foreground">Siste research-sammendrag</h2>
          {annotationCtx?.enabled ? (
            <UserAnnotatableText
              containerKey="research_latest_summary"
              text={latest.summary}
              as="div"
              className="mt-2 whitespace-pre-wrap text-sm text-foreground"
            />
          ) : (
            <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{latest.summary}</p>
          )}
        </section>
      ) : null}

      {perspectives.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Perspektiver</h2>
          {(['for', 'mot', 'nøytral'] as const).map((stance) =>
            byStance[stance].length > 0 ? (
              <div key={stance}>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {STANCE_LABELS[stance]}
                </h3>
                <ul className="mt-2 space-y-3">
                  {byStance[stance].map((p, idx) => (
                    <li key={`${stance}-${idx}`} className="rounded-lg border border-border p-3 text-sm">
                      <p className="font-medium">{p.actor}</p>
                      {annotationCtx?.enabled ? (
                        <UserAnnotatableText
                          containerKey={`research_perspective_${stance}_${idx}`}
                          text={p.summary}
                          className="mt-1 text-muted-foreground"
                        />
                      ) : (
                        <p className="mt-1 text-muted-foreground">{p.summary}</p>
                      )}
                      {p.quotes?.length ? (
                        <ul className="mt-2 space-y-1 text-xs">
                          {p.quotes.map((q, qi) => (
                            <li key={qi}>
                              {annotationCtx?.enabled ? (
                                <UserAnnotatableText
                                  containerKey={`research_quote_${stance}_${idx}_${qi}`}
                                  text={`«${q.text}»`}
                                  as="span"
                                  className="text-foreground"
                                />
                              ) : (
                                <span className="text-foreground">«{q.text}»</span>
                              )}
                              {q.url ? (
                                <>
                                  {' '}
                                  <a
                                    href={q.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-brand hover:underline"
                                  >
                                    {q.publisher ?? 'Kilde'}
                                  </a>
                                </>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
        </section>
      ) : null}

      {latest?.sources?.length ? (
        <section>
          <h2 className="text-sm font-semibold text-foreground">Ekstra kilder fra research</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {latest.sources.map((s, i) => (
              <li key={i}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-brand hover:underline"
                >
                  {s.title ?? s.url}
                </a>
                {s.publisher ? (
                  <span className="text-muted-foreground"> · {s.publisher}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

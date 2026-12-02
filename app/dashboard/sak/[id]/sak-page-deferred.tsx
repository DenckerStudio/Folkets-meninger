import type { StortingetSakDetail } from '@/lib/stortinget';
import type { AiSummary as StoredAiSummary } from '@/lib/ai-summary/types';
import { findOpenStortingetPollForIssue } from '@/lib/polls/service';
import { classifySakKind, getSakKindLabel } from '@/lib/stortinget-sak-presentation';
import { buildPageMetadata, truncateDescription } from '@/lib/seo/metadata';
import { SAK_META_TOOLTIPS } from '@/lib/stortinget-sak-tooltips';
import { SakMetaCard, SakSectionHeading, SakStatusBadge } from '@/components/sak/sak-meta';
import { SAK_CATEGORY_BADGE_CLASS, SAK_KIND_BADGE_CLASS, SAK_TYPE_BADGE_CLASS } from '@/lib/sak-status';
import { SaksgangTimeline } from '@/components/sak/saksgang-timeline';
import { SaksgangDisclosure, SAK_OVERSIKT_SAKSGANG_ANCHOR_ID } from '@/components/sak/saksgang-disclosure';
import {
  buildSaksgangSteps,
  latestPastSaksgangEventDate,
  resolveSakLastUpdatedDate,
} from '@/lib/sak/saksgang-steps';
import { formatSakDate, formatSakDateFromRaw } from '@/lib/sak/date-format';
import { sakNummerMetaSessionPart } from '@/lib/sak/sak-meta-display';
import { sakDocumentDisplayTitle } from '@/lib/sak/documents-filter';
import { komiteNameFromDetail } from '@/lib/sak/similar-issues-labels';
import Link from 'next/link';
import { ExternalLink, Tag } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { routes } from '@/lib/routes';
import { redactPublicFolkChoiceFields } from '@/lib/public-aggregate/folk-public-output';
import { isResearchTopicDedicatedIssueId } from '@/lib/sak/research-topic-dedicated-issue';
import { publicSakSummaryLead } from '@/lib/ai-summary/sak-summary-fetch';
import PoliticianResponseForm from './politician-response-form';
import ExpandableText from './expandable-text';
import { SakArgumentsSection } from '@/components/sak/sak-arguments-section';
import { SakDocumentsPanel } from '@/components/sak/sak-documents-panel';
import { SakDocumentsShortlist } from '@/components/sak/sak-documents-shortlist';
import { SakFolketsViljeVsStortingetSection } from '@/components/sak/sak-folkets-vilje-vs-stortinget-section';
import { SakPageSearchCorpus } from '@/components/sak/sak-page-search-corpus';
import { SakPageTabs } from '@/components/sak/sak-page-tabs';
import { SakTabSlot } from '@/components/sak/sak-tab-slot';
import { SakTabImpactCalculator } from '@/components/sak/sak-tab-impact-calculator';
import { SakTabKnowledgeQuiz } from '@/components/sak/sak-tab-knowledge-quiz';
import { SimilarIssuesSection } from '@/components/sak/similar-issues-section';
import { TopicAroundSakSection } from '@/components/search/topic-around-sak-section';
import { fetchSimilarSakerWithStatus } from '@/lib/sak/similar-issues';
import { dedupeSimilarSaker } from '@/lib/sak/similar-issues-dedupe';
import {
  SAK_OVERSIKT_RELATERT_ANCHOR_ID,
  similarIssuesShowsInToc,
  shouldShowSakOversiktRelatertAnchor,
  topicAroundShowsInToc,
  type SakOversiktRelatertTocInput,
} from '@/lib/sak/sak-oversikt-related-toc';
import { isTopicAroundSearchEnabled } from '@/lib/search/topic-around-enabled';
import { SakMeningerSection } from '@/components/sak/sak-meninger-section';
import { SakStortingetPollAggregateSection } from '@/components/sak/sak-stortinget-poll-aggregate-section';
import { parseSakPageTabParam } from '@/lib/sak/sak-page-tabs';
import { SakOversiktShell } from '@/components/sak/sak-oversikt-shell';
import type { SakOversiktTocEntry } from '@/components/sak/sak-oversikt-toc';
import { SakImpactExcerpt } from '@/components/sak/sak-impact-excerpt';
import { SakOpenPollStickySlot } from '@/components/sak/sak-open-poll-sticky-slot';
import { isSakKnowledgeQuizEnabled } from '@/lib/sak/flags';
import StanceSection from './stance-section';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import { getSakDocumentsWithStatus } from '@/lib/stortinget-document-ingest';
import Image from 'next/image';
import { getPersonbildeUrl } from '@/lib/stortinget-utils';

import { SAK_PAGE_TYPE_LABELS } from '@/lib/sak/sak-page-presentation';

export type SakPageBundle = {
  sak: import('@/lib/stortinget').SakListItem;
  detail: StortingetSakDetail;
  issueMeta: import('@/lib/stortinget-detail-cache-types').SakIssueMeta | null;
};

export async function SakPageDeferred({
  bundle,
  initialTab,
  initialDocumentId,
  openStortingetPoll,
  storedSummary,
}: {
  bundle: SakPageBundle;
  initialTab: ReturnType<typeof parseSakPageTabParam>;
  initialDocumentId?: string;
  openStortingetPoll: Awaited<ReturnType<typeof findOpenStortingetPollForIssue>>;
  storedSummary: StoredAiSummary | null;
}) {
  const { sak, detail: detailedContent, issueMeta } = bundle;
  const initialPublicFolk = redactPublicFolkChoiceFields({
    for: sak.votes.for,
    against: sak.votes.against,
    abstain: sak.votes.abstain,
    total: sak.votes.total,
  });
  const isDedicatedResearchSak = isResearchTopicDedicatedIssueId(sak.id);
  const [documents, voteringer, similarLoad] = await Promise.all([
    isDedicatedResearchSak ? Promise.resolve([]) : getSakDocumentsWithStatus(sak.id, detailedContent),
    isDedicatedResearchSak ? Promise.resolve([]) : fetchSakVoteringer(sak.id),
    isDedicatedResearchSak
      ? Promise.resolve({ status: 'ok' as const, items: [] })
      : fetchSimilarSakerWithStatus(sak.id),
  ]);

  const innstillingstekst = detailedContent?.innstillingstekst;
  const kortvedtak = detailedContent?.kortvedtak;
  const vedtakstekst = detailedContent?.vedtakstekst;
  const parentestekst = detailedContent?.parentestekst;

  const sakNummer = detailedContent?.sak_nummer;
  const sakSesjon = detailedContent?.sak_sesjon;
  const henvisning = detailedContent?.henvisning;
  const komite = detailedContent?.komite;

  const saksgang = detailedContent?.saksgang;
  const saksgangSteps = buildSaksgangSteps(saksgang?.saksgang_steg_liste);

  const forslagstillere = detailedContent?.sak_opphav?.forslagstiller_liste || [];
  const saksordfoerere = detailedContent?.saksordfoerer_liste || [];
  const emner = detailedContent?.emne_liste || [];
  const stikkord = detailedContent?.stikkord_liste || [];
  const relaterteSaker = detailedContent?.sak_relasjon_liste || [];
  const officialTitle = (detailedContent?.korttittel || detailedContent?.tittel || sak.title).trim();
  const officialDescription = (detailedContent?.tittel || sak.summary || '').trim();
  const descriptionToShow =
    officialDescription && officialDescription !== officialTitle ? officialDescription : '';

  const showKnowledgeQuiz = isSakKnowledgeQuizEnabled();

  const treatmentStatus = sak.status;
  const isFerdigbehandlet = treatmentStatus === 'closed';
  const showSaksgangInOverview = isFerdigbehandlet && saksgangSteps.length > 0;
  const saksgangFinishedDateLabel = (() => {
    const latest = latestPastSaksgangEventDate(saksgang?.saksgang_steg_liste);
    return latest ? formatSakDate(latest) : null;
  })();

  const displaySakKind =
    sak.sakKind ??
    classifySakKind({
      henvisning: sak.henvisning ?? henvisning,
      dokumentgruppe:
        typeof detailedContent?.dokumentgruppe === 'number' ? detailedContent.dokumentgruppe : null,
    });

  const similarCurrent = {
    komite: komiteNameFromDetail(komite),
    emner: emner.flatMap((emne: { navn?: string } | string) => {
      const name = typeof emne === 'string' ? emne : emne?.navn;
      return name?.trim() ? [name.trim()] : [];
    }),
    sakKind: displaySakKind,
  };

  const relaterteSakIds = relaterteSaker.flatMap((rel: { relatert_sak?: { id?: unknown } }) => {
    const id = rel.relatert_sak?.id;
    return id != null ? [String(id)] : [];
  });

  const hasTopicAround = !isDedicatedResearchSak && topicAroundShowsInToc(isTopicAroundSearchEnabled());

  const similarItemsForSection =
    similarLoad.status === 'ok'
      ? dedupeSimilarSaker(similarLoad.items, sak.id, relaterteSakIds)
      : [];

  const relatedTocInput: SakOversiktRelatertTocInput = {
    hasRelaterteSaker: relaterteSaker.length > 0,
    similarShowsSection: similarIssuesShowsInToc({
      loadStatus: similarLoad.status,
      itemCount: similarItemsForSection.length,
    }),
    hasTopicAround,
  };

  const showRelatertAnchor = shouldShowSakOversiktRelatertAnchor(relatedTocInput);

  const oversiktToc: SakOversiktTocEntry[] = [
    { id: 'sak-oversikt-metadata', label: 'Nøkkelinfo' },
    ...(showSaksgangInOverview ? [{ id: SAK_OVERSIKT_SAKSGANG_ANCHOR_ID, label: 'Saksgang' }] : []),
    ...(innstillingstekst ? [{ id: 'sak-oversikt-innstilling', label: 'Innstilling' }] : []),
    ...(forslagstillere.length > 0 ? [{ id: 'sak-oversikt-forslagstillere', label: 'Forslagstillere' }] : []),
    ...(saksordfoerere.length > 0 ? [{ id: 'sak-oversikt-ordforer', label: 'Saksordførere' }] : []),
    { id: 'sak-oversikt-konsekvens', label: 'Konsekvenser' },
  ];

  return (
    <>
      {!isDedicatedResearchSak && !openStortingetPoll ? (
        <SakStortingetPollAggregateSection sakId={sak.id} />
      ) : null}

      {!isDedicatedResearchSak && !isFerdigbehandlet && saksgangSteps.length > 0 ? (
        <SaksgangTimeline saksgangName={saksgang?.navn} steps={saksgangSteps} />
      ) : null}

      {!isDedicatedResearchSak ? (
        <SakPageSearchCorpus
          sakId={sak.id}
          title={officialTitle}
          summary={descriptionToShow || publicSakSummaryLead(storedSummary) || null}
          documents={documents.map((doc) => ({ id: doc.id, title: sakDocumentDisplayTitle(doc.title) }))}
          innstillingstekst={innstillingstekst}
        />
      ) : null}

      <SakPageTabs
        initialTab={initialTab}
        documentCount={documents.length}
        oversikt={
          <SakOversiktShell toc={oversiktToc} relatedToc={relatedTocInput}>
            {detailedContent ? (
              <div
                id="sak-oversikt-metadata"
                className="scroll-mt-below-sak-tabs grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {sakNummer && sakSesjon ? (
                  <SakMetaCard icon="file-text" label="Saksnummer" tooltipKey="saksnummer">
                    Sak nr. {sakNummer}{' '}
                    <span className="whitespace-nowrap">{sakNummerMetaSessionPart(String(sakSesjon))}</span>
                  </SakMetaCard>
                ) : null}
                {henvisning ? (
                  <SakMetaCard icon="external-link" label="Dokumentreferanse" tooltipKey="dokumentreferanse">
                    {henvisning}
                  </SakMetaCard>
                ) : null}
                {komite ? (
                  <SakMetaCard icon="building-2" label="Komité" tooltipKey="komite">
                    {typeof komite === 'object' ? komite.navn : komite}
                  </SakMetaCard>
                ) : null}
              </div>
            ) : null}

            {showSaksgangInOverview ? (
              <SaksgangDisclosure
                saksgangName={saksgang?.navn}
                steps={saksgangSteps}
                finishedDateLabel={saksgangFinishedDateLabel}
              />
            ) : null}

            {!isDedicatedResearchSak && documents.length > 0 ? (
              <SakDocumentsShortlist sakId={sak.id} documentCount={documents.length} />
            ) : null}

            {innstillingstekst ? (
              <div
                id="sak-oversikt-innstilling"
                className="scroll-mt-below-sak-tabs rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6"
              >
                <SakSectionHeading
                  title="Komiteens innstilling (Stortinget)"
                  tooltipKey="innstilling"
                  icon="file-text"
                  iconClassName="w-5 h-5 text-brand"
                />
                <p className="mb-3 text-sm text-muted-foreground">
                  Offisiell innstillingstekst fra Stortingets data — partienes begrunnelser ligger ofte i
                  dokumentene under fanen Dokumenter.
                </p>
                <ExpandableText title="Innstilling" text={innstillingstekst} />
              </div>
            ) : null}

            {forslagstillere.length > 0 ? (
              <div
                id="sak-oversikt-forslagstillere"
                className="scroll-mt-below-sak-tabs rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6"
              >
                <SakSectionHeading
                  title="Forslagstillere"
                  tooltipKey="forslagstillere"
                  icon="users"
                  iconClassName="w-5 h-5 text-brand"
                />
                <p className="mb-3 text-sm text-muted-foreground">
                  Navn og parti fra Stortingets åpne data — ikke appens vurdering av saken.
                </p>
                <div className="flex flex-wrap gap-3">
                  {forslagstillere.map((f: any, i: number) => {
                    const content = (
                      <>
                        <div className="relative w-8 h-8 rounded-full overflow-hidden bg-muted flex-shrink-0">
                          {f.id ? (
                            <Image
                              src={getPersonbildeUrl(String(f.id), 'lite', true)}
                              alt={`${f.fornavn || ''} ${f.etternavn || ''}`.trim() || 'Forslagstiller'}
                              fill
                              className="object-cover"
                              sizes="32px"
                            />
                          ) : (
                            <div className="w-full h-full rounded-full bg-brand/10 flex items-center justify-center text-brand font-bold text-xs">
                              {f.fornavn?.[0]}{f.etternavn?.[0]}
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-foreground">{f.fornavn} {f.etternavn}</div>
                          {f.parti?.navn && (
                            <div className="text-xs text-muted-foreground">{f.parti.navn}</div>
                          )}
                        </div>
                      </>
                    );

                    return f.id ? (
                      <Link
                        key={f.id}
                        href={routes.politiker(String(f.id))}
                        className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2 border border-border hover:border-brand/40 hover:bg-brand/5 transition-colors"
                      >
                        {content}
                      </Link>
                    ) : (
                      <div key={i} className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2 border border-border">
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {saksordfoerere.length > 0 ? (
              <div
                id="sak-oversikt-ordforer"
                className="scroll-mt-below-sak-tabs rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6"
              >
                <SakSectionHeading
                  title="Saksordførere"
                  tooltipKey="saksordfoerer"
                  icon="users"
                  iconClassName="w-5 h-5 text-amber-600 dark:text-amber-400"
                />
                <div className="flex flex-wrap gap-3">
                  {saksordfoerere.map((s: any, i: number) => {
                    const content = (
                      <>
                        <div className="relative w-8 h-8 rounded-full overflow-hidden bg-muted flex-shrink-0">
                          {s.id ? (
                            <Image
                              src={getPersonbildeUrl(String(s.id), 'lite', true)}
                              alt={`${s.fornavn || ''} ${s.etternavn || ''}`.trim() || 'Saksordfører'}
                              fill
                              className="object-cover"
                              sizes="32px"
                            />
                          ) : (
                            <div className="w-full h-full rounded-full bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-700 dark:text-amber-300 font-bold text-xs">
                              {s.fornavn?.[0]}{s.etternavn?.[0]}
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-foreground">{s.fornavn} {s.etternavn}</div>
                          {s.parti?.navn && (
                            <div className="text-xs text-muted-foreground">{s.parti.navn}</div>
                          )}
                        </div>
                      </>
                    );

                    return s.id ? (
                      <Link
                        key={s.id}
                        href={routes.politiker(String(s.id))}
                        className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/40 rounded-lg px-3 py-2 border border-amber-100 dark:border-amber-900/50 hover:border-amber-200 dark:border-amber-900/50 transition-colors"
                      >
                        {content}
                      </Link>
                    ) : (
                      <div key={i} className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/40 rounded-lg px-3 py-2 border border-amber-100 dark:border-amber-900/50">
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {!isDedicatedResearchSak ? <SakImpactExcerpt sakId={sak.id} /> : null}

            {!isDedicatedResearchSak && showKnowledgeQuiz ? (
              <SakTabKnowledgeQuiz sakId={sak.id} variant="pre-vote" />
            ) : null}

            <StanceSection
              sakId={sak.id}
              sakTitle={officialTitle}
              sakSummary={descriptionToShow || officialTitle}
            />

            {showRelatertAnchor ? (
              <div id={SAK_OVERSIKT_RELATERT_ANCHOR_ID} className="scroll-mt-below-sak-tabs space-y-6">
                {relaterteSaker.length > 0 ? (
                  <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
                    <h2 className="mb-4 text-lg font-bold text-foreground">Relaterte saker</h2>
                    <div className="space-y-2">
                      {relaterteSaker.map((rel: any, i: number) => {
                        const relSak = rel.relatert_sak;
                        if (!relSak) return null;
                        return (
                          <Link
                            key={i}
                            href={`/dashboard/sak/${relSak.id}`}
                            className="group block rounded-lg border border-border bg-muted/50 p-3 transition-colors hover:bg-muted"
                          >
                            <div className="text-sm font-medium text-foreground group-hover:text-brand">
                              {relSak.korttittel || relSak.tittel}
                            </div>
                            {rel.relasjonstype ? (
                              <div className="mt-1 text-xs text-muted-foreground">{rel.relasjonstype}</div>
                            ) : null}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {!isDedicatedResearchSak ? (
                  <SimilarIssuesSection
                    sakId={sak.id}
                    current={similarCurrent}
                    excludeIssueIds={relaterteSakIds}
                    initialLoad={similarLoad}
                  />
                ) : null}

                {!isDedicatedResearchSak ? (
                  <TopicAroundSakSection
                    issueId={sak.id}
                    title={officialTitle}
                    summary={descriptionToShow || null}
                    relatedIssueIds={relaterteSakIds}
                  />
                ) : null}
              </div>
            ) : null}
          </SakOversiktShell>
        }
        argumenter={
          <SakTabSlot>
            {!isDedicatedResearchSak ? (
              <SakArgumentsSection sakId={sak.id} innstillingstekst={innstillingstekst} />
            ) : (
              <EmptyState
                compact
                title="Ingen argumenter for denne saken"
                description="Argumenter hentes fra dokumentmerknader og folkets meninger når saken har Stortinget-kilder i appen."
              />
            )}
          </SakTabSlot>
        }
        dokumenter={
          <div className="space-y-6">
            {documents.length > 0 ? (
              <SakDocumentsPanel
                sakId={sak.id}
                initialDocuments={documents}
                initialDocumentId={initialDocumentId}
              />
            ) : (
              <EmptyState
                compact
                title="Ingen saksdokumenter ennå"
                description={
                  isDedicatedResearchSak
                    ? 'Denne saken har ingen saksdokumenter i appen.'
                    : 'Dokumenter hentes inn fra Stortinget når de er tilgjengelige.'
                }
              />
            )}

            {parentestekst ? (
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <p className="text-sm text-muted-foreground">{parentestekst}</p>
              </div>
            ) : null}

            {(innstillingstekst || kortvedtak || vedtakstekst) ? (
              <div className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
                <h2 className="mt-0 text-xl font-bold text-foreground">Sakens detaljerte innhold</h2>
                {innstillingstekst ? <ExpandableText title="Innstilling" text={innstillingstekst} /> : null}
                {kortvedtak ? <ExpandableText title="Kortvedtak" text={kortvedtak} /> : null}
                {vedtakstekst ? <ExpandableText title="Vedtakstekst" text={vedtakstekst} /> : null}
              </div>
            ) : null}

            {(emner.length > 0 || stikkord.length > 0) ? (
              <div className="flex flex-wrap gap-2">
                {emner.map((e: any, i: number) => (
                  <span key={`e-${i}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-brand/10 text-brand border border-brand/20">
                    <Tag className="w-3 h-3" />
                    {e.navn || e}
                  </span>
                ))}
                {stikkord.map((s: any, i: number) => (
                  <span key={`s-${i}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
                    {typeof s === 'object' ? s.navn : s}
                  </span>
                ))}
              </div>
            ) : null}

            {!isDedicatedResearchSak ? (
              <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:flex-wrap sm:gap-4">
                <a
                  href={`https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=${sak.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-brand transition-colors"
                >
                  <ExternalLink className="mr-1.5 w-4 h-4" aria-hidden />
                  Kilde: stortinget.no (sak {sak.id})
                </a>
                <a
                  href={`https://data.stortinget.no/eksport/sak?sakid=${sak.id}&format=json`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-brand transition-colors"
                >
                  <ExternalLink className="mr-1.5 w-4 h-4" aria-hidden />
                  Teknisk saksdata fra Stortinget
                </a>
              </div>
            ) : null}
          </div>
        }
        stortinget={
          <SakTabSlot>
            {!isDedicatedResearchSak ? (
              <SakFolketsViljeVsStortingetSection
                sakId={sak.id}
                voteringer={voteringer}
                initialFolk={initialPublicFolk}
                sakVedtak={{
                  kortvedtak: kortvedtak ?? null,
                  vedtakstekst: vedtakstekst ?? null,
                }}
              />
            ) : (
              <EmptyState
                compact
                title="Ingen Stortinget-sammenligning"
                description="Denne saken er en research-sak uten Stortinget-voteringer i appen."
              />
            )}
          </SakTabSlot>
        }
        diskusjon={
          <div className="space-y-6">
            <SakMeningerSection sakId={sak.id} />
            <PoliticianResponseForm sakId={sak.id} />
          </div>
        }
        konsekvens={
          <div className="space-y-6">
            <SakTabImpactCalculator
              sakId={sak.id}
              sakTitle={officialTitle}
              sakSummary={descriptionToShow || officialTitle}
            />
          </div>
        }
      />
      {!isDedicatedResearchSak && openStortingetPoll ? (
        <SakOpenPollStickySlot sakId={sak.id} openPoll={openStortingetPoll} />
      ) : null}
    </>
  );
}

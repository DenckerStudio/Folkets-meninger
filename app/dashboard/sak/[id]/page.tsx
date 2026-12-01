import type { Metadata } from 'next';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { getSakPageBundle } from '@/lib/stortinget-page-bundle.server';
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
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ExternalLink, Tag } from 'lucide-react';
import { BackButton } from '@/components/dashboard/back-button';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { routes } from '@/lib/routes';
import { getServerSupabase } from '@/lib/supabase-server';
import { redactPublicFolkChoiceFields } from '@/lib/public-aggregate/folk-public-output';
import { findOpenStortingetPollForIssue } from '@/lib/polls/service';
import { isResearchTopicDedicatedIssueId } from '@/lib/sak/research-topic-dedicated-issue';
import { readAiSummaryFromDb } from '@/lib/ai-summary/service';
import { publicSakSummaryLead } from '@/lib/ai-summary/sak-summary-fetch';
import AiSummary from './ai-summary';
import PoliticianResponseForm from './politician-response-form';
import FadeIn from '@/components/fade-in';
import ExpandableText from './expandable-text';
import { SakArgumentsSection } from '@/components/sak/sak-arguments-section';
import { SakDocumentsPanel } from '@/components/sak/sak-documents-panel';
import { SakDocumentsShortlist } from '@/components/sak/sak-documents-shortlist';
import { SakFolketsViljeVsStortingetSection } from '@/components/sak/sak-folkets-vilje-vs-stortinget-section';
import { SakPageSearchCorpus } from '@/components/sak/sak-page-search-corpus';
import { SakPageActions } from '@/components/sak/sak-page-actions';
import { SakPageTabs } from '@/components/sak/sak-page-tabs';
import { SakTabSlot } from '@/components/sak/sak-tab-slot';
import { ImpactCalculator } from '@/components/sak/impact-calculator';
import { KnowledgeQuiz } from '@/components/sak/knowledge-quiz';
import { SimilarIssuesSection } from '@/components/sak/similar-issues-section';
import { TopicAroundSakSection } from '@/components/search/topic-around-sak-section';
import { fetchSimilarSakerWithStatus } from '@/lib/sak/similar-issues';
import { dedupeSimilarSaker } from '@/lib/sak/similar-issues-dedupe';
import {
  SAK_OVERSIKT_RELATERT_ANCHOR_ID,
  similarIssuesShowsInToc,
  shouldShowSakOversiktRelatertAnchor,
  type SakOversiktRelatertTocInput,
} from '@/lib/sak/sak-oversikt-related-toc';
import { sakPageTopicAroundWillRender } from '@/lib/search/topic-around-sak-visibility';
import { SakMeningerSection } from '@/components/sak/sak-meninger-section';
import { SakStortingetPollAggregateSection } from '@/components/sak/sak-stortinget-poll-aggregate-section';
import { parseSakPageTabParam } from '@/lib/sak/sak-page-tabs';
import { buildSakStatusHighlight } from '@/lib/sak/sak-status-highlights';
import { fetchStortingetHoringer } from '@/lib/stortinget-horinger';
import { SakKortFortalt } from '@/components/sak/sak-kort-fortalt';
import { SakStatusCard } from '@/components/sak/sak-status-card';
import { SakOversiktShell } from '@/components/sak/sak-oversikt-shell';
import type { SakOversiktTocEntry } from '@/components/sak/sak-oversikt-toc';
import { SakImpactExcerpt } from '@/components/sak/sak-impact-excerpt';
import { SakOpenPollStickySlot } from '@/components/sak/sak-open-poll-sticky-slot';
import { isSakKnowledgeQuizEnabled } from '@/lib/sak/flags';
import { cn } from '@/lib/utils';
import StanceSection from './stance-section';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import { getSakDocumentsWithStatus } from '@/lib/stortinget-document-ingest';
import Image from 'next/image';
import { getPersonbildeUrl } from '@/lib/stortinget-utils';
export const dynamic = 'force-dynamic';

const sakTypeMap: Record<number, string> = {
  0: 'Alminnelig sak',
  1: 'Lovsak',
  2: 'Stortingssak',
  3: 'Budsjett',
  4: 'Interpellasjon',
  5: 'Spørsmål',
};

function sakShareDescription(
  sak: { summary?: string | null },
  detail: StortingetSakDetail,
  title: string,
): string {
  const source = (
    sak.summary ||
    detail.innstillingstekst ||
    detail.kortvedtak ||
    detail.vedtakstekst ||
    detail.tittel ||
    ''
  ).trim();
  return source
    ? truncateDescription(source)
    : `Les om saken «${truncateDescription(title, 90)}» på Folkets Meninger.`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const bundle = await getSakPageBundle(id).catch(() => null);

  if (!bundle) {
    return buildPageMetadata({
      title: 'Sak ikke funnet',
      description: 'Saken finnes ikke eller er ikke tilgjengelig.',
      canonicalPath: `/dashboard/sak/${id}`,
      robots: { index: false, follow: false },
    });
  }

  const { sak, detail } = bundle;
  const title = (detail.korttittel || detail.tittel || sak.title || 'Stortingssak').trim();
  const description = sakShareDescription(sak, detail, title);

  const keywords = [
    ...(detail.emne_liste ?? []).map((emne) => emne.navn),
    ...(detail.stikkord_liste ?? []).map((stikkord) =>
      typeof stikkord === 'string' ? stikkord : stikkord.navn,
    ),
  ]
    .map((keyword) => keyword?.trim())
    .filter((keyword): keyword is string => Boolean(keyword))
    .slice(0, 10);

  return buildPageMetadata({
    title: truncateDescription(title, 70),
    description,
    canonicalPath: `/dashboard/sak/${id}`,
    openGraphType: 'article',
    images: [`/dashboard/sak/${encodeURIComponent(id)}/opengraph-image`],
    ...(keywords.length ? { keywords } : {}),
  });
}

export default async function SakPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ dokument?: string | string[]; fane?: string | string[] }>;
}) {
  const resolvedParams = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const dokumentParam = resolvedSearch?.dokument;
  const initialDocumentId =
    typeof dokumentParam === 'string' ? dokumentParam.trim() : undefined;
  const faneParam = resolvedSearch?.fane;
  const hasExplicitFane =
    (typeof faneParam === 'string' && faneParam.trim().length > 0) ||
    (Array.isArray(faneParam) && faneParam.some((value) => typeof value === 'string' && value.trim().length > 0));
  const initialTab =
    initialDocumentId && !hasExplicitFane
      ? 'dokumenter'
      : parseSakPageTabParam(resolvedSearch?.fane);
  const bundle = await getSakPageBundle(resolvedParams.id);

  if (!bundle) {
    notFound();
  }

  const { sak, detail: detailedContent, issueMeta } = bundle;
  const initialPublicFolk = redactPublicFolkChoiceFields({
    for: sak.votes.for,
    against: sak.votes.against,
    abstain: sak.votes.abstain,
    total: sak.votes.total,
  });
  const isDedicatedResearchSak = isResearchTopicDedicatedIssueId(sak.id);
  const [documents, voteringer, summaryRead, linkedHearings] = await Promise.all([
    isDedicatedResearchSak ? Promise.resolve([]) : getSakDocumentsWithStatus(sak.id, detailedContent),
    isDedicatedResearchSak ? Promise.resolve([]) : fetchSakVoteringer(sak.id),
    isDedicatedResearchSak
      ? Promise.resolve({ status: 'ok' as const, summary: null })
      : readAiSummaryFromDb(sak.id),
    isDedicatedResearchSak ? Promise.resolve([]) : fetchStortingetHoringer().catch(() => []),
  ]);
  const storedSummary = summaryRead.status === 'ok' ? summaryRead.summary : null;

  const innstillingstekst = detailedContent?.innstillingstekst;
  const kortvedtak = detailedContent?.kortvedtak;
  const vedtakstekst = detailedContent?.vedtakstekst;
  const parentestekst = detailedContent?.parentestekst;

  const sakType = detailedContent?.type != null ? sakTypeMap[detailedContent.type] || `Type ${detailedContent.type}` : null;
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
  const displaySakKind =
    sak.sakKind ??
    classifySakKind({
      henvisning: sak.henvisning ?? henvisning,
      dokumentgruppe:
        typeof detailedContent?.dokumentgruppe === 'number' ? detailedContent.dokumentgruppe : null,
    });

  const officialTitle = (detailedContent?.korttittel || detailedContent?.tittel || sak.title).trim();
  const officialDescription = (detailedContent?.tittel || sak.summary || '').trim();
  const descriptionToShow =
    officialDescription && officialDescription !== officialTitle ? officialDescription : '';

  const supabase = await getServerSupabase();
  const openStortingetPoll = await findOpenStortingetPollForIssue(sak.id, supabase);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const showKnowledgeQuiz = isSakKnowledgeQuizEnabled();

  const treatmentStatus = sak.status;

  const lastUpdatedLabel = formatSakDateFromRaw(
    resolveSakLastUpdatedDate({
      sakDate: sak.date,
      cachedLastUpdatedAt: issueMeta?.lastUpdatedAt,
      saksgangSteg: saksgang?.saksgang_steg_liste,
    }),
  );

  const statusHighlight =
    !isDedicatedResearchSak
      ? buildSakStatusHighlight({
          sakId: sak.id,
          detail: detailedContent,
          treatmentStatus,
          linkedHearings,
          kortvedtak,
          vedtakstekst,
        })
      : null;

  const isFerdigbehandlet = treatmentStatus === 'closed';
  const showSaksgangInOverview = isFerdigbehandlet && saksgangSteps.length > 0;
  const saksgangFinishedDateLabel =
    statusHighlight?.decisionDateLabel ??
    (() => {
      const latest = latestPastSaksgangEventDate(saksgang?.saksgang_steg_liste);
      return latest ? formatSakDate(latest) : null;
    })();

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

  const [similarLoad, hasTopicAround] = !isDedicatedResearchSak
    ? await Promise.all([
        fetchSimilarSakerWithStatus(sak.id),
        sakPageTopicAroundWillRender({
          issueId: sak.id,
          title: officialTitle,
          summary: descriptionToShow || null,
          relatedIssueIds: relaterteSakIds,
        }),
      ])
    : [{ status: 'ok' as const, items: [] }, false];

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
    <DashboardPage
      className={cn(
        'mx-auto w-full min-w-0 max-w-5xl overflow-x-clip sm:space-y-10',
        openStortingetPoll && 'pb-[calc(9.5rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(8.5rem+env(safe-area-inset-bottom,0px))]',
      )}
    >
      <FadeIn delay={0.1}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <BackButton fallbackHref={routes.utforsk} />
          <SakPageActions
            sakId={sak.id}
            title={officialTitle}
            description={sakShareDescription(sak, detailedContent, officialTitle)}
            className="sm:justify-end"
          />
        </div>
      </FadeIn>

      <FadeIn delay={0.2} direction="up">
        <div className="space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center gap-1.5 opacity-90">
            {displaySakKind ? (
              <SakStatusBadge
                label={getSakKindLabel(displaySakKind)}
                tooltip={
                  displaySakKind === 'lovforslag'
                    ? SAK_META_TOOLTIPS.lovforslag
                    : SAK_META_TOOLTIPS.representantforslag
                }
                className={`${SAK_KIND_BADGE_CLASS} text-xs`}
              />
            ) : null}
            {sak.category && (!displaySakKind || sak.category !== getSakKindLabel(displaySakKind)) ? (
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${SAK_CATEGORY_BADGE_CLASS}`}>
                {sak.category}
              </span>
            ) : null}
            {sakType ? (
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${SAK_TYPE_BADGE_CLASS}`}>
                {sakType}
              </span>
            ) : null}
            {lastUpdatedLabel ? (
              <span className="w-full text-xs text-muted-foreground sm:ml-auto sm:w-auto whitespace-nowrap">
                Sist oppdatert: {lastUpdatedLabel}
              </span>
            ) : null}
          </div>

          <h1
            id="sak-tittel"
            className="text-balance text-xl font-semibold tracking-tight break-words text-foreground sm:text-2xl"
          >
            {officialTitle}
          </h1>
          {descriptionToShow ? (
            <p id="sak-offisiell-beskrivelse" className="text-sm leading-relaxed text-muted-foreground">
              {descriptionToShow}
            </p>
          ) : null}
          {!isDedicatedResearchSak && statusHighlight ? (
            <SakStatusCard sakId={sak.id} highlight={statusHighlight} />
          ) : null}
          {!isDedicatedResearchSak ? (
            <>
              <SakKortFortalt summary={storedSummary} />
              <AiSummary
                sakId={sak.id}
                initialSummary={storedSummary}
                leadShownAbove={publicSakSummaryLead(storedSummary)}
                stortingetPageUrl={`https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=${sak.id}`}
              />
            </>
          ) : null}
          {(sak.henvisning || henvisning) ? (
            <p className="text-sm text-muted-foreground">{sak.henvisning || henvisning}</p>
          ) : null}
        </div>
      </FadeIn>

      {!isDedicatedResearchSak && !openStortingetPoll ? (
        <FadeIn delay={0.25} direction="up">
          <SakStortingetPollAggregateSection sakId={sak.id} />
        </FadeIn>
      ) : null}

      {!isDedicatedResearchSak && !isFerdigbehandlet && saksgangSteps.length > 0 ? (
        <FadeIn delay={0.28} direction="up">
          <SaksgangTimeline saksgangName={saksgang?.navn} steps={saksgangSteps} />
        </FadeIn>
      ) : null}

      {!isDedicatedResearchSak ? (
        <FadeIn delay={0.24} direction="up">
          <SakPageSearchCorpus
            sakId={sak.id}
            title={officialTitle}
            summary={descriptionToShow || publicSakSummaryLead(storedSummary) || null}
            documents={documents.map((doc) => ({ id: doc.id, title: sakDocumentDisplayTitle(doc.title) }))}
            innstillingstekst={innstillingstekst}
          />
        </FadeIn>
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
              <KnowledgeQuiz sakId={sak.id} variant="pre-vote" />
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
            <ImpactCalculator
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
    </DashboardPage>
  );
}

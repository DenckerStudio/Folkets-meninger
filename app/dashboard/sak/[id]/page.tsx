import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { HistoricalPollBackground } from '@/components/polls/historical-poll-background';
import { getHistoricalPollTheme, HISTORICAL_POLL_DESCRIPTION } from '@/lib/polls/historical-background';
import { QuietDisclosure } from '@/components/ui/quiet-disclosure';
import { getSakPageBundle } from '@/lib/stortinget-page-bundle.server';
import { classifySakKind, getSakKindLabel } from '@/lib/stortinget-sak-presentation';
import { buildPageMetadata, truncateDescription } from '@/lib/seo/metadata';
import { SAK_META_TOOLTIPS } from '@/lib/stortinget-sak-tooltips';
import { SakStatusBadge } from '@/components/sak/sak-meta';
import { SAK_CATEGORY_BADGE_CLASS, SAK_KIND_BADGE_CLASS, SAK_TYPE_BADGE_CLASS } from '@/lib/sak-status';
import {
  buildSaksgangSteps,
  resolveSakLastUpdatedDate,
} from '@/lib/sak/saksgang-steps';
import { formatSakDateFromRaw } from '@/lib/sak/date-format';
import { notFound } from 'next/navigation';
import { BackButton } from '@/components/dashboard/back-button';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { routes } from '@/lib/routes';
import { getServerSupabase } from '@/lib/supabase-server';
import { findOpenStortingetPollForIssue } from '@/lib/polls/service';
import { isResearchTopicDedicatedIssueId } from '@/lib/sak/research-topic-dedicated-issue';
import { readAiSummaryFromDb } from '@/lib/ai-summary/service';
import { publicSakSummaryLead } from '@/lib/ai-summary/sak-summary-fetch';
import { SakPageActions } from '@/components/sak/sak-page-actions';
import { parseSakPageTabParam, type SakPageTabId } from '@/lib/sak/sak-page-tabs';
import { SakAltaBoundaryMap } from '@/components/sak/sak-alta-boundary-map';
import { reviewedAltaCase, getReviewedAltaOverview } from '@/lib/sak/geography/alta-map';
import { SakContextualModule } from '@/components/sak/sak-contextual-module';
import { loadRegisteredContextModule } from '@/lib/sak/contextual-module-loader';
import { buildSakNavigationLinks } from '@/lib/sak/sak-page-navigation';
import { loadSakArgumentsBundle, sakArgumentsHasContent } from '@/lib/sak/arguments/load-sak-arguments';
import type { SakArgumentsBundle } from '@/lib/sak/arguments/types';
import { buildSakStatusHighlight } from '@/lib/sak/sak-status-highlights';
import { fetchStortingetHoringerForSak } from '@/lib/stortinget-horinger';
import { SakKortFortalt } from '@/components/sak/sak-kort-fortalt';
import { SakStatusCard } from '@/components/sak/sak-status-card';
import { SakAiSummaryDeferred } from '@/components/sak/sak-ai-summary-deferred';
import { SakPageDeferredFallback } from '@/components/sak/sak-page-deferred-fallback';
import { GlossaryPublicScope } from '@/components/glossary/glossary-public-scope';
import { GlossaryRichText } from '@/components/glossary/glossary-rich-text';
import { SakOpenPollStickySlot } from '@/components/sak/sak-open-poll-sticky-slot';
import { SakDraftSimilarIssues } from '@/components/sak/sak-draft-similar-issues';
import { SakPublishedTags } from '@/components/sak/sak-published-tags';
import { SakSprakValg } from '@/components/sak/sak-sprak-valg';
import { resolveSakMetadataDescription } from '@/lib/issue-content-drafts/metadata-description';
import {
  getPublishedIssuePublicContent,
  getPublishedIssueSeoDescription,
} from '@/lib/issue-content-drafts/published-seo.server';
import { loadPublishedSimilarIssueLinks } from '@/lib/issue-content-drafts/similar-issue-links.server';
import { loadOfficialRelatedEvidence } from '@/lib/sak/official-related-evidence.server';
import { parseSakSprakParam } from '@/lib/issue-translations/parse-sprak-param';
import { getPublishedIssueTranslations } from '@/lib/issue-translations/published.server';
import { resolveSakSprakView } from '@/lib/issue-translations/resolve-sak-sprak-view';
import { getSakPageTypeLabel, sakShareDescription } from '@/lib/sak/sak-page-presentation';
import {
  resolveSakTitleDisplay,
  resolveStortingetOfficialTitle,
} from '@/lib/sak/sak-title-display';
import { cn } from '@/lib/utils';
import { SakPageDeferred } from './sak-page-deferred';
import { SakPartyPromisesSection } from '@/components/party-promises/sak-party-promises-section';
import { NewsletterForm } from '@/components/newsletter-form';
import { loadPartyPromisesForSak } from '@/lib/party-promises/public-read.server';
import StanceSection from './stance-section';
import { SakRelatedSakerHoringer } from '@/components/sak/sak-related-saker-horinger';
import { loadSakRelatedDiscovery } from '@/lib/sak/sak-related-discovery.server';
import { ContentListenPlayer } from '@/components/audio/content-listen-player';
import { RybbitSakView } from '@/components/analytics/rybbit-view-events';
import { SaksbriefJumpNav } from '@/components/sak/saksbrief-jump-nav';
import { SaksbriefMetaHeader } from '@/components/sak/saksbrief-meta-header';
import { SaksbriefSaksgangStrip } from '@/components/sak/saksbrief-saksgang-strip';
import { SaksbriefStemmekartAsync } from '@/components/sak/saksbrief-stemmekart-async';
import { PartyInlineMarkProvider } from '@/components/saker/party-inline-mark-context';
import { komiteNameFromDetail } from '@/lib/sak/similar-issues-labels';
import {
  SAKSBRIEF_DOKUMENTER_ANCHOR_ID,
  SAKSBRIEF_FOLKET_ANCHOR_ID,
  SAKSBRIEF_SAMMENDRAG_ANCHOR_ID,
} from '@/lib/sak/anchors';

export const dynamic = 'force-dynamic';
async function SakPageNavigation({
  sakPath, sprak, initialTab, hasStemmekart, argumentsPromise, contextModuleExpiresAt,
}: {
  sakPath: string; sprak?: string; initialTab: SakPageTabId;
  hasStemmekart: boolean; argumentsPromise: Promise<SakArgumentsBundle>; contextModuleExpiresAt?: number;
}) {
  const hasArguments = sakArgumentsHasContent(await argumentsPromise);
  return <SaksbriefJumpNav links={buildSakNavigationLinks({ sakPath, sprak, hasStemmekart, hasArguments, contextModuleExpiresAt })} initialTab={initialTab} />;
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

  const { sak, detail, issueMeta } = bundle;
  const historicalTheme = getHistoricalPollTheme(sak.id, detail.tittel || sak.summary);
  if (historicalTheme) {
    return buildPageMetadata({
      title: `Historisk temasak: ${historicalTheme.title}`,
      description: HISTORICAL_POLL_DESCRIPTION,
      canonicalPath: routes.sak(sak.id),
      images: [`${routes.sak(sak.id)}/opengraph-image?v=historikk1`],
    });
  }
  const baseTitleDisplay = resolveSakTitleDisplay({
    shortTitle: issueMeta?.shortTitle,
    officialTitle: resolveStortingetOfficialTitle({ tittel: detail.tittel, sakTitle: sak.title }),
  });
  const translations = await getPublishedIssueTranslations(id);
  const sprakView = resolveSakSprakView({
    requestedSprak: null,
    publishedNb: translations.publishedNb,
    publishedNn: translations.publishedNn,
    originalTitleDisplay: baseTitleDisplay,
  });
  const title = (sprakView.heading || 'Stortingssak').trim();
  const fallbackDescription = sakShareDescription(sak, detail, title);
  const publishedSeo = await getPublishedIssueSeoDescription(id);
  const description = resolveSakMetadataDescription(publishedSeo, fallbackDescription);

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
  searchParams?: Promise<{
    dokument?: string | string[];
    fane?: string | string[];
    sprak?: string | string[];
  }>;
}) {
  const resolvedParams = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const requestedSprak = parseSakSprakParam(resolvedSearch?.sprak);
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
  const altaMap = reviewedAltaCase({
    requestedId: resolvedParams.id, displayedId: sak.id,
    officialId: detailedContent?.id, officialTitle: detailedContent?.tittel,
    numericStatus: detailedContent?.status, finished: detailedContent?.ferdigbehandlet,
  }) ? getReviewedAltaOverview() : null;
  const isDedicatedResearchSak = isResearchTopicDedicatedIssueId(sak.id);
  // Share the argument lookup between the single nav and deferred detail panels.
  // Neither lookup blocks the server-rendered title/status/summary.
  const argumentsPromise: Promise<SakArgumentsBundle> = isDedicatedResearchSak
    ? Promise.resolve({ for: [], mot: [], emptyMessage: null })
    : loadSakArgumentsBundle(sak.id).catch(() => ({ for: [], mot: [], emptyMessage: null }));
  const supabase = await getServerSupabase();

  const [summaryRead, linkedHearings, openStortingetPoll, publishedContent, issueTranslations] =
    await Promise.all([
      isDedicatedResearchSak
        ? Promise.resolve({ status: 'ok' as const, summary: null })
        : readAiSummaryFromDb(sak.id),
      isDedicatedResearchSak
        ? Promise.resolve([])
        : fetchStortingetHoringerForSak(sak.id).catch(() => []),
      findOpenStortingetPollForIssue(sak.id, supabase),
      getPublishedIssuePublicContent(sak.id),
      getPublishedIssueTranslations(sak.id),
    ]);

  // Research/AI suggestions cannot establish a relation by themselves. The current
  // route must bind to an exact official case and use its official source material.
  const relatedEvidence = !isDedicatedResearchSak
    ? await loadOfficialRelatedEvidence(resolvedParams.id, detailedContent)
    : null;
  const [similarIssueLinks, partyPromises, contextualModule] = await Promise.all([
    relatedEvidence && publishedContent?.similarIssueIds.length
      ? loadPublishedSimilarIssueLinks(relatedEvidence, publishedContent.similarIssueIds)
      : Promise.resolve([]),
    relatedEvidence ? loadPartyPromisesForSak(relatedEvidence) : Promise.resolve([]),
    loadRegisteredContextModule({ caseId: resolvedParams.id, displayedId: sak.id, displayedStatus: sak.status, displayedNumericStatus: sak.stortingetNumericStatus, metadata: issueMeta, detail: detailedContent, evidence: relatedEvidence }),
  ]);

  const storedSummary = summaryRead.status === 'ok' ? summaryRead.summary : null;
  const henvisning = detailedContent?.henvisning;
  const kortvedtak = detailedContent?.kortvedtak;
  const vedtakstekst = detailedContent?.vedtakstekst;
  const saksgang = detailedContent?.saksgang;

  const displaySakKind =
    sak.sakKind ??
    classifySakKind({
      henvisning: sak.henvisning ?? henvisning,
      dokumentgruppe:
        typeof detailedContent?.dokumentgruppe === 'number' ? detailedContent.dokumentgruppe : null,
    });

  const baseTitleDisplay = resolveSakTitleDisplay({
    shortTitle: issueMeta?.shortTitle,
    officialTitle: resolveStortingetOfficialTitle({
      tittel: detailedContent?.tittel,
      sakTitle: sak.title,
    }),
  });
  const sprakView = resolveSakSprakView({
    requestedSprak,
    publishedNb: issueTranslations.publishedNb,
    publishedNn: issueTranslations.publishedNn,
    originalTitleDisplay: baseTitleDisplay,
  });
  const historicalThemeText = detailedContent.tittel || sak.summary;
  const historicalTheme = getHistoricalPollTheme(sak.id, historicalThemeText);
  const pageHeading = historicalTheme ? `Historisk temasak: ${historicalTheme.title}` : sprakView.heading || 'Stortingssak';
  const officialTitleUnderHeading = historicalTheme ? null : sprakView.officialTitle;

  const sakType = getSakPageTypeLabel(detailedContent?.type);

  const relaterteSakIds = (detailedContent?.sak_relasjon_liste ?? []).flatMap(
    (rel: { relatert_sak?: { id?: unknown } }) => {
      const id = rel.relatert_sak?.id;
      return typeof id === 'string' || typeof id === 'number' ? [String(id)] : [];
    },
  );

  const relatedDiscovery =
    !isDedicatedResearchSak
      ? await loadSakRelatedDiscovery({
          sakId: sak.id,
          linkedHearings,
          excludeIssueIds: [...relaterteSakIds, ...similarIssueLinks.map(item => item.id)],
        })
      : [];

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
          treatmentStatus: sak.status,
          linkedHearings,
          kortvedtak,
          vedtakstekst,
        })
      : null;

  const komiteName = komiteNameFromDetail(detailedContent?.komite);
  const briefOfficialTitle = (
    detailedContent?.korttittel ||
    detailedContent?.tittel ||
    sak.title
  ).trim();
  const briefOfficialDescription = (detailedContent?.tittel || sak.summary || '').trim();
  const briefDescriptionLead =
    briefOfficialDescription && briefOfficialDescription !== briefOfficialTitle
      ? briefOfficialDescription
      : '';
  const henvisningForBrief =
    (sak.henvisning || henvisning || briefDescriptionLead || '').trim() || null;
  const navInput = { sakPath: routes.sak(sak.id), sprak: requestedSprak ?? undefined, hasStemmekart: !isDedicatedResearchSak, contextModuleExpiresAt: contextualModule?.expiresAtMs };

  return (
    <GlossaryPublicScope>
    <RybbitSakView sakId={sak.id} />
    <PartyInlineMarkProvider>
    <DashboardPage
      className={cn(
        'mx-auto w-full min-w-0 max-w-5xl overflow-x-clip space-y-6 sm:space-y-8',
        openStortingetPoll && 'pb-[calc(9.5rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(8.5rem+env(safe-area-inset-bottom,0px))]',
      )}
    >
      <BackButton fallbackHref={routes.saker} />

      <section className="space-y-5 sm:space-y-6">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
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
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${SAK_CATEGORY_BADGE_CLASS}`}
              >
                {sak.category}
              </span>
            ) : null}
            {sakType ? (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${SAK_TYPE_BADGE_CLASS}`}
              >
                {sakType}
              </span>
            ) : null}
            {lastUpdatedLabel ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                Sist oppdatert: {lastUpdatedLabel}
              </span>
            ) : null}
          </div>

          <h1
            id="sak-tittel"
            className="max-w-4xl break-words text-balance text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl"
          >
            {pageHeading}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <SakPageActions
              sakId={sak.id}
              title={pageHeading}
              description={historicalTheme ? HISTORICAL_POLL_DESCRIPTION : sakShareDescription(sak, detailedContent, pageHeading)}
              appearance="editorial"
              showStance={!isDedicatedResearchSak}
            />
            <Suspense fallback={null}>
              <SakSprakValg
                showMachineTranslatedLabel={sprakView.showMachineTranslatedLabel}
                alternate={sprakView.alternate}
              />
            </Suspense>
          </div>
          {historicalTheme ? (
            <div className="space-y-2">
              <HistoricalPollBackground summary={historicalThemeText} theme />
              <Link href={routes.poll(historicalTheme.pollId)} className="inline-flex min-h-11 items-center font-medium text-sm text-brand hover:underline">
                Se den avsluttede avstemningen og tilknyttede kilder
              </Link>
            </div>
          ) : null}
        </header>

        {!isDedicatedResearchSak && statusHighlight ? (
          <SakStatusCard sakId={sak.id} highlight={statusHighlight} />
        ) : null}
      </section>

      <Suspense fallback={<SaksbriefJumpNav links={buildSakNavigationLinks({ ...navInput, hasArguments: false })} initialTab={initialTab} />}>
        <SakPageNavigation {...navInput} initialTab={initialTab} argumentsPromise={argumentsPromise} />
      </Suspense>

      <section id={SAKSBRIEF_SAMMENDRAG_ANCHOR_ID} className="scroll-mt-below-sak-tabs space-y-5 sm:space-y-6">

        {!isDedicatedResearchSak ? (
          <SakKortFortalt
            summary={storedSummary}
            vedtakText={sak.status === 'closed' ? kortvedtak ?? null : null}
            vedtakLabel={statusHighlight?.outcomeKind === 'unknown' ? 'Stortingets tekst' : 'Vedtak'}
          />
        ) : null}
        {!isDedicatedResearchSak ? (
          <SakAiSummaryDeferred
            sakId={sak.id}
            initialSummary={storedSummary}
            leadShownAbove={publicSakSummaryLead(storedSummary)}
            stortingetPageUrl={`https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=${sak.id}`}
          />
        ) : null}
        {(!isDedicatedResearchSak || officialTitleUnderHeading || publishedContent?.tags.length) ? (
          <QuietDisclosure title="Saksdetaljer, saksgang og lyd">
            {!isDedicatedResearchSak ? (
              <>
                <SaksbriefMetaHeader
                  highlight={null}
                  komiteName={komiteName}
                  sakNummer={detailedContent?.sak_nummer}
                  sakSesjon={detailedContent?.sak_sesjon}
                  henvisning={henvisningForBrief}
                />
                <SaksbriefSaksgangStrip detail={detailedContent ?? null} treatmentStatus={sak.status} />
                <ContentListenPlayer kind="sak" id={sak.id} label="Lytt til saken" />
              </>
            ) : null}
            {officialTitleUnderHeading ? (
              <div className="space-y-1" id="sak-offisiell-tittel">
                <p className="text-sm font-medium text-muted-foreground">Offisiell tittel</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <GlossaryRichText text={officialTitleUnderHeading} />
                </p>
              </div>
            ) : null}
            {publishedContent?.tags.length ? <SakPublishedTags tags={publishedContent.tags} /> : null}
          </QuietDisclosure>
        ) : null}
        {contextualModule ? <SakContextualModule module={contextualModule} /> : null}
        {altaMap ? <SakAltaBoundaryMap map={altaMap} /> : null}
        {!isDedicatedResearchSak ? (
          <div id={SAKSBRIEF_FOLKET_ANCHOR_ID} className="scroll-mt-below-sak-tabs">
            <StanceSection
              sakId={sak.id}
              sakTitle={pageHeading}
              sakSummary={officialTitleUnderHeading || pageHeading}
            />
          </div>
        ) : null}

        {(similarIssueLinks.length > 0 || relatedDiscovery.length > 0 || partyPromises.length > 0) ? (
          <QuietDisclosure title="Relaterte saker og partiprogram">
            {similarIssueLinks.length > 0 ? (
              <SakDraftSimilarIssues items={similarIssueLinks} />
            ) : null}
            {relatedDiscovery.length > 0 ? (
              <SakRelatedSakerHoringer items={relatedDiscovery} />
            ) : null}
            <SakPartyPromisesSection promises={partyPromises} />
          </QuietDisclosure>
        ) : null}
      </section>

      {!isDedicatedResearchSak ? (
        <Suspense
          fallback={
            <div
              className="rounded-2xl border border-border bg-muted/20 p-6 text-sm text-muted-foreground"
              role="status"
              aria-live="polite"
            >
              Henter stemmekart…
            </div>
          }
        >
          <SaksbriefStemmekartAsync
            sakId={sak.id}
            sakVedtak={{
              kortvedtak: kortvedtak ?? null,
              vedtakstekst: vedtakstekst ?? null,
            }}
            treatmentStatus={sak.status}
          />
        </Suspense>
      ) : null}

      <div id={SAKSBRIEF_DOKUMENTER_ANCHOR_ID} className="scroll-mt-below-sak-tabs" aria-hidden />

      <Suspense fallback={<SakPageDeferredFallback />}>
        <SakPageDeferred
          bundle={bundle}
          initialTab={initialTab}
          argumentsPromise={argumentsPromise}
          initialDocumentId={initialDocumentId}
          openStortingetPoll={openStortingetPoll}
          storedSummary={storedSummary}
        />
      </Suspense>

      {!isDedicatedResearchSak && openStortingetPoll ? (
        <Suspense fallback={null}>
          <SakOpenPollStickySlot sakId={sak.id} openPoll={openStortingetPoll} />
        </Suspense>
      ) : null}

      <NewsletterForm variant="inline" trackingSource="sak_page" className="mt-8" />
    </DashboardPage>
    </PartyInlineMarkProvider>
    </GlossaryPublicScope>
  );
}

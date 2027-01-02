import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { formatPollDeadline } from '@/lib/format/date';
import { notFound } from 'next/navigation';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { PageHeader } from '@/components/page-header';
import { HistoricalPollBackground } from '@/components/polls/historical-poll-background';
import { hasHistoricalPollBackground, HISTORICAL_POLL_DESCRIPTION } from '@/lib/polls/historical-background';
import { PollJourneyBackgroundSections } from '@/components/polls/poll-journey-background';
import { PollJourneyNav } from '@/components/polls/poll-journey-nav';
import { QuietDisclosure } from '@/components/ui/quiet-disclosure';
import { presentPollJourneyBackground, pollJourneyLinks, POLL_JOURNEY_ANCHORS } from '@/lib/polls/poll-journey';
import { PollBallot } from '@/components/polls/poll-ballot';
import { PollRetiredNotice } from '@/components/polls/poll-retired-notice';
import { PollShareButton } from '@/components/polls/poll-share-button';
import { PollResultView } from '@/components/polls/poll-result-view';
import { SakRelatedSporsmalSection } from '@/components/sak/sak-related-sporsmal-section';
import { isAdmin } from '@/lib/admin/gate';
import { getServerSupabase } from '@/lib/supabase-server';
import { formatPollDisplayTitle } from '@/lib/polls/display-title';
import { pollBallotRunningTextPhrase } from '@/lib/polls/ballot-buttons';
import { pollStatusLabel, pollTrackLabel } from '@/lib/polls/labels';
import {
  buildPollDetailPageMetadata,
  buildRetiredPollDetailPageMetadata,
} from '@/lib/polls/page-metadata';
import { isPublicAvstemningTrack } from '@/lib/polls/public-tracks';
import { getRetiredSystemPollById } from '@/lib/polls/retired-system';
import {
  getPublicPollById,
  getPollTotals,
  getPollTotalsByFylke,
  getResearchTopicIdForPoll,
  getUserPollVote,
  isPollVotingOpen,
} from '@/lib/polls/service';
import {
  preparePollFylkeForViewer,
  redactPollTotalsForViewer,
} from '@/lib/polls/poll-distribution-reveal';
import { isShareablePoll } from '@/lib/polls/share';
import { isSharePollsEnabled } from '@/lib/polls/share-flag';
import { resolvePollSourceSakLink } from '@/lib/polls/stortinget-issue-link';
import { routes } from '@/lib/routes';
import { stripFixedSummaryOpening } from '@/lib/format/summary-opening';
import { truncateDescription } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const retired = await getRetiredSystemPollById(id);
  if (retired) return buildRetiredPollDetailPageMetadata(id);

  const poll = await getPublicPollById(id);
  if (!poll || !isPublicAvstemningTrack(poll.track)) return {};

  const totals = await getPollTotals(id).catch(() => ({
    ja: 0,
    nei: 0,
    blank: 0,
    total: 0,
  }));
  return buildPollDetailPageMetadata(poll, totals);
}

export default async function PollDetailPage({ params }: PageProps) {
  const { id } = await params;

  const retired = await getRetiredSystemPollById(id);
  if (retired) {
    return (
      <DashboardPage className="mx-auto max-w-3xl space-y-5 sm:space-y-6">
        <Link
          href={routes.avstemninger}
          className="-ml-1 inline-flex min-h-11 items-center rounded-md px-1 text-sm font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Alle avstemninger
        </Link>
        <PollRetiredNotice />
      </DashboardPage>
    );
  }

  const poll = await getPublicPollById(id);
  if (!poll || !isPublicAvstemningTrack(poll.track)) notFound();

  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [totals, byFylke, voteState] = await Promise.all([
    getPollTotals(id, supabase),
    getPollTotalsByFylke(id, undefined, supabase),
    user ? getUserPollVote(user.id, id) : Promise.resolve({ hasVoted: false, vote: null }),
  ]);

  const sharePageEnabled =
    isShareablePoll(poll) &&
    (isSharePollsEnabled() || (user ? await isAdmin(user.id, user.email) : false));

  const votingOpen = isPollVotingOpen(poll);
  const fylkeForViewer = preparePollFylkeForViewer(byFylke, votingOpen, voteState.hasVoted);

  const researchTopicId = await getResearchTopicIdForPoll(poll.id);
  const sakLink = resolvePollSourceSakLink(poll.stortingetIssueId, { researchTopicId });
  const sourceUrls = poll.sourceUrls.filter((source) => !sakLink || source.url !== sakLink.href);
  const historicalBackground = hasHistoricalPollBackground(poll);
  const neutralSummary = stripFixedSummaryOpening(poll.neutralSummary);
  const deadline = formatPollDeadline(poll.closesAt);
  const background = presentPollJourneyBackground(neutralSummary, historicalBackground);
  const hasSources = Boolean(sakLink || sourceUrls.length);
  const hasBackground = historicalBackground || background.overview.length > 0 || hasSources;
  const nav = pollJourneyLinks({
    hasBackground, hasArguments: background.hasArguments, hasKnowledge: false, votingOpen,
  });

  return (
    <DashboardPage className="mx-auto max-w-3xl space-y-5 sm:space-y-6">
      <Link
        href={routes.avstemninger}
        className="-ml-1 inline-flex min-h-11 items-center rounded-md px-1 text-sm font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Alle avstemninger
      </Link>
      <SurfaceCard padded={false} className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-brand">{pollTrackLabel(poll.track)}</span>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-foreground">
              {votingOpen ? pollStatusLabel(poll.status) : 'Avsluttet'}
            </span>
            {deadline ? <span className="text-muted-foreground">{votingOpen ? `Stenger ${deadline}` : `Frist ${deadline}`}</span> : null}
          </div>
          {isShareablePoll(poll) ? (
            <PollShareButton
              pollId={poll.id}
              title={formatPollDisplayTitle(poll.title)}
              historicalBackground={historicalBackground}
              description={
                historicalBackground ? HISTORICAL_POLL_DESCRIPTION : neutralSummary
                  ? truncateDescription(neutralSummary)
                  : `Stem ${pollBallotRunningTextPhrase()}. Se hva andre mener på Folkets Meninger.`
              }
              sharePageEnabled={sharePageEnabled}
            />
          ) : null}
        </div>
        <PageHeader title={formatPollDisplayTitle(poll.title)} />
        <p className="text-sm leading-relaxed text-muted-foreground">
          {hasBackground ? (votingOpen ? 'Gjør deg kjent med saken før du tar stilling.' : 'Se den avsluttede avstemningen og tilknyttet bakgrunn.') : 'Publisert bakgrunn og kilder er ikke tilgjengelige for denne avstemningen.'}
        </p>
      </SurfaceCard>
      <PollJourneyNav links={nav} />
      <PollJourneyBackgroundSections
        background={background}
        historicalContent={historicalBackground ? <HistoricalPollBackground summary={poll.neutralSummary} /> : undefined}
        sources={hasSources ? (
          <QuietDisclosure title={historicalBackground ? 'Tilknyttede kilder fra avstemningen' : 'Kilder og bakgrunn'}>
            <ul className="divide-y divide-border text-sm">
              {sakLink ? (
                <li>
                  <Link href={sakLink.href} className="flex min-h-11 items-center gap-2 py-2 font-medium text-brand hover:underline">
                    {sakLink.kind === 'stortinget' ? `Stortingssak ${poll.stortingetIssueId}` : sakLink.label}
                  </Link>
                </li>
              ) : null}
              {sourceUrls.map(source => (
                <li key={source.url}>
                  <a href={source.url} className="flex min-h-11 items-center justify-between gap-3 py-2 text-brand hover:underline" rel="noreferrer" target="_blank">
                    <span className="min-w-0 break-words">{source.label || source.url}</span>
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="sr-only"> (åpner i ny fane)</span>
                  </a>
                </li>
              ))}
            </ul>
          </QuietDisclosure>
        ) : undefined}
        sourceNote={!historicalBackground ? (
          !background.overview.length && hasSources
            ? 'En publisert oppsummering er ikke tilgjengelig. Les kildene for å forstå saken.'
            : !hasSources && background.overview.length
              ? 'Kildelenker er ikke tilgjengelige for denne avstemningen.'
              : undefined
        ) : undefined}
      />
      <section id={POLL_JOURNEY_ANCHORS.ballot} aria-label={votingOpen ? 'Stem og resultat' : 'Resultat'} className="scroll-mt-[calc(var(--site-header-height)+3.5rem)] space-y-4">
        {votingOpen && !voteState.hasVoted ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Denne avstemningen har ikke en kildekontrollert kunnskapstest tilgjengelig ennå. Du kan fortsatt stemme.
          </p>
        ) : null}
        <PollBallot
          pollId={poll.id}
          votingOpen={votingOpen}
          initialTotals={redactPollTotalsForViewer(totals, votingOpen, voteState.hasVoted)}
          initialVote={voteState.vote}
          refreshAfterVote
        />
        <SurfaceCard padded={false} className="p-4 sm:p-5">
          <section aria-labelledby="poll-counties-heading" className="space-y-3">
            <h2 id="poll-counties-heading" className="text-base font-semibold text-foreground">Resultat per fylke</h2>
            <PollResultView
              byFylke={fylkeForViewer.byFylke}
              hiddenUntilVote={fylkeForViewer.hiddenUntilVote}
            />
          </section>
        </SurfaceCard>
      </section>
      {poll.stortingetIssueId ? (
        <SakRelatedSporsmalSection issueId={poll.stortingetIssueId} />
      ) : null}
    </DashboardPage>
  );
}

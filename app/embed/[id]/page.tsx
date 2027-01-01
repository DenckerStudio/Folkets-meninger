import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HistoricalPollBackground } from '@/components/polls/historical-poll-background';
import { hasHistoricalPollBackground, HISTORICAL_POLL_BACKGROUND_LABEL, HISTORICAL_POLL_DESCRIPTION } from '@/lib/polls/historical-background';
import { SharePollWidget } from '@/components/polls/share-poll-widget';
import { EmbedThemeController } from '@/components/polls/embed-theme';
import { PollRetiredNotice } from '@/components/polls/poll-retired-notice';
import { isAdmin } from '@/lib/admin/gate';
import {
  getPollTotals,
  getResearchTopicIdForPoll,
  getPublicPollById,
  getUserPollVote,
  isPollVotingOpen,
} from '@/lib/polls/service';
import { redactPollTotalsForViewer } from '@/lib/polls/poll-distribution-reveal';
import { stripFixedSummaryOpening } from '@/lib/format/summary-opening';
import { parsePollEmbedOptions } from '@/lib/polls/embed';
import { resolvePublicPollSharePage } from '@/lib/polls/retired-system';
import { buildPollShareRelativePath, buildPollShareUrl, isShareablePoll } from '@/lib/polls/share';
import { isSharePollsEnabled } from '@/lib/polls/share-flag';
import { resolveRequestShareOrigin } from '@/lib/polls/share-server';
import { getServerSupabase } from '@/lib/supabase-server';
import { resolvePollSourceSakLink } from '@/lib/polls/stortinget-issue-link';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const STORTINGET_DISCLAIMER =
  'Uoffisiell meningsmåling på Folkets Meninger. Ikke en avstemning i Stortinget.';

export default async function PollEmbedPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const query = await searchParams;

  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const enabled = isSharePollsEnabled() || (user ? await isAdmin(user.id, user.email) : false);
  if (!enabled) notFound();

  const resolved = await resolvePublicPollSharePage(id, getPublicPollById);
  if (resolved.kind === 'missing') notFound();

  const options = parsePollEmbedOptions(query);
  const compact = options.size === 'compact';

  if (resolved.kind === 'retired') {
    return (
      <div lang="nb">
        <EmbedThemeController theme={options.theme} />
        <div className="bg-background p-3">
          <div
            className={cn(
              'mx-auto w-full max-w-xl bg-card',
              compact ? 'p-4' : 'p-5',
              options.border && 'border border-border',
            )}
            style={{ borderRadius: options.radius }}
          >
            <PollRetiredNotice
              compact
              headingLevel="h2"
              variant="bare"
              linkOpensInNewTab
            />
          </div>
        </div>
      </div>
    );
  }

  const poll = resolved.poll;
  if (!isShareablePoll(poll)) notFound();

  const [totals, voteState, origin] = await Promise.all([
    getPollTotals(id, supabase),
    user ? getUserPollVote(user.id, id) : Promise.resolve({ hasVoted: false, vote: null }),
    resolveRequestShareOrigin(),
  ]);

  const shareUrl = buildPollShareUrl(id, origin);
  const votingOpen = isPollVotingOpen(poll);
  const openOnSite = buildPollShareRelativePath(poll.id, { ref: 'embed' });
  const researchTopicId = await getResearchTopicIdForPoll(poll.id);
  const sakLink = resolvePollSourceSakLink(poll.stortingetIssueId, { researchTopicId });
  const historicalBackground = hasHistoricalPollBackground(poll);
  const neutralSummary = stripFixedSummaryOpening(poll.neutralSummary);

  return (
    <div lang="nb">
      <EmbedThemeController theme={options.theme} />
      <div className="bg-background p-3">
        <div
          className={cn(
            'mx-auto w-full max-w-xl space-y-4 bg-card',
            compact ? 'p-4' : 'p-5',
            options.border && 'border border-border',
          )}
          style={{ borderRadius: options.radius }}
        >
          <header className="flex items-center justify-between gap-3">
            <span className="text-sm font-extrabold tracking-tight text-brand">
              Folkets <span className="text-brand-accent">Meninger</span>
            </span>
            {!compact ? (
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {historicalBackground ? 'Avsluttet avstemning' : 'Hva mener du?'}
              </span>
            ) : null}
          </header>

          <h1
            id="embed-poll-question"
            className="text-lg font-bold leading-snug text-foreground sm:text-xl"
          >
            {poll.title}
          </h1>
          {historicalBackground ? (compact ? (
            <p className="text-xs text-muted-foreground">{HISTORICAL_POLL_BACKGROUND_LABEL}</p>
          ) : <HistoricalPollBackground summary={poll.neutralSummary} />) : !compact && neutralSummary ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              {neutralSummary.slice(0, 240)}
            </p>
          ) : null}

          <SharePollWidget
            pollId={poll.id}
            title={poll.title}
            votingOpen={votingOpen}
            initialTotals={redactPollTotalsForViewer(totals, votingOpen, voteState.hasVoted)}
            initialVote={voteState.vote}
            shareUrl={shareUrl}
            variant="embed"
            size={options.size}
            refCode={options.ref}
            headingId="embed-poll-question"
            historicalBackground={historicalBackground}
            shareDescription={historicalBackground ? HISTORICAL_POLL_DESCRIPTION : undefined}
          />

          <p className="text-[11px] leading-relaxed text-muted-foreground">{STORTINGET_DISCLAIMER}</p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
            {sakLink ? (
              <Link
                href={sakLink.href}
                target="_blank"
                rel="noreferrer noopener"
                className="font-medium text-brand hover:underline"
              >
                {sakLink.kind === 'stortinget'
                  ? 'Les saken på Folkets Meninger'
                  : sakLink.label}
              </Link>
            ) : null}
            <a
              href={historicalBackground ? routes.poll(poll.id) : openOnSite}
              target="_blank"
              rel="noreferrer noopener"
              className="font-medium text-brand hover:underline"
            >
              {historicalBackground ? 'Se resultat, historisk tekst og kilder' : 'Åpne på Folkets Meninger'}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

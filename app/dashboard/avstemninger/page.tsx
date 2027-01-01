import Link from 'next/link';
import { EmptyState } from '@/components/dashboard/empty-state';
import { routes } from '@/lib/routes';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { PageHeader } from '@/components/page-header';
import {
  AvstemningerSections,
  type AvstemningPollCardItem,
} from '@/components/polls/avstemninger-sections';
import { PollListEmptyState } from '@/components/polls/poll-list-empty-state';
import { groupAvstemningPolls } from '@/lib/polls/avstemning-list-grouping';
import { getPollTotals, getUserHasVotedOnPolls, listOpenPolls } from '@/lib/polls/service';
import { getServerSupabase } from '@/lib/supabase-server';
import { redactPollTotalsForViewer } from '@/lib/polls/poll-distribution-reveal';
import { isPollVotingOpen } from '@/lib/polls/format';
import { pollBallotRunningTextPhrase } from '@/lib/polls/ballot-buttons';
import { buildPageMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildPageMetadata({
  title: 'Avstemninger',
  description:
    `Nasjonale spørsmål med ${pollBallotRunningTextPhrase()}. Se resultatene og delta i avstemninger.`,
  canonicalPath: '/dashboard/avstemninger',
});

async function enrichPollCards(
  polls: Awaited<ReturnType<typeof listOpenPolls>>,
  supabase: Awaited<ReturnType<typeof getServerSupabase>>,
  userId: string | undefined,
): Promise<AvstemningPollCardItem[]> {
  const pollIds = polls.map((p) => p.id);
  const votedPollIds = userId ? await getUserHasVotedOnPolls(userId, pollIds) : new Set<string>();
  return Promise.all(
    polls.map(async (poll) => {
      const totals = await getPollTotals(poll.id, supabase);
      const hasVoted = votedPollIds.has(poll.id);
      const votingOpen = isPollVotingOpen(poll);
      return {
        poll,
        totals: redactPollTotalsForViewer(totals, votingOpen, hasVoted),
        hasVoted,
      };
    }),
  );
}

export default async function AvstemningerPage() {
  // Only this page distinguishes failed list reads from genuinely empty publication.
  const polls = await listOpenPolls(40, { strict: true }).catch(() => null);
  if (polls === null) {
    return (
      <DashboardPage className="space-y-5">
        <PageHeader title="Avstemninger" description="Les, forstå og delta i nasjonale avstemninger." tourMobileId="avstemninger" />
        <EmptyState
          compact
          tone="error"
          title="Kunne ikke hente avstemningene"
          description="Prøv igjen om litt. Du kan fortsatt utforske sakene."
          action={<Link href={routes.saker} className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">Se saker</Link>}
        />
      </DashboardPage>
    );
  }
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const withTotals = await enrichPollCards(polls, supabase, user?.id);
  const grouped = groupAvstemningPolls(polls);
  const byId = new Map(withTotals.map((item) => [item.poll.id, item] as const));

  const mapGrouped = (sectionPolls: typeof polls) =>
    sectionPolls.map((p) => byId.get(p.id)).filter((item): item is AvstemningPollCardItem => item != null);

  const open = mapGrouped(grouped.open);
  const actions = mapGrouped(grouped.actions);
  const closed = mapGrouped(grouped.closed);

  return (
    <DashboardPage className="space-y-5">
      <PageHeader
        title="Avstemninger"
        description="Les om spørsmålene, delta i åpne avstemninger og se resultatene av avsluttede avstemninger."
        tourMobileId="avstemninger"
      />
      {withTotals.length === 0 ? (
        <PollListEmptyState className="min-h-0" />
      ) : (
        <AvstemningerSections open={open} actions={actions} closed={closed} />
      )}
    </DashboardPage>
  );
}
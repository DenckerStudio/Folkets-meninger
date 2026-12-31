import type { FolkVoteCounts, SakVotering } from '@/lib/alignment/types';
import type { SakVedtakContext } from '@/lib/alignment/sak-vedtak';
import { buildSakFolkVsStortingetView, type SakFolkVsStortingetViewModel } from '@/lib/sak/folk-vs-stortinget-view';
import { isPollVotingOpen } from '@/lib/polls/format';
import { findPublicPollForIssue, getPollTotals, getUserPollVote } from '@/lib/polls/service';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import { getParticipationTotalsBatch } from '@/lib/issue-participation-totals';
import { redactPublicFolkChoiceFields } from '@/lib/public-aggregate/folk-public-output';
import { getServerSupabase } from '@/lib/supabase-server';

export type SakFolkVsStortingetBundle = {
  model: SakFolkVsStortingetViewModel;
  /** Aggregates from issue_stances (enig/uenig) — for holdning vs. folket copy. */
  stanceFolk: FolkVoteCounts;
};

function participationToFolkCounts(
  totals: { for: number; against: number; abstain: number; total: number; suppressed?: boolean } | undefined,
): FolkVoteCounts {
  if (!totals || totals.suppressed) {
    return { for: 0, against: 0, abstain: 0, total: 0 };
  }
  return redactPublicFolkChoiceFields({
    for: totals.for,
    against: totals.against,
    abstain: totals.abstain,
    total: totals.total,
  });
}

export async function loadSakFolkVsStortingetBundle(args: {
  sakId: string;
  sakVedtak: SakVedtakContext;
  /** Historic anonyme stemmer / listeaggregat (sak.votes). */
  historicFolk: FolkVoteCounts;
  voteringer?: readonly SakVotering[];
}): Promise<SakFolkVsStortingetBundle> {
  const { sakId, sakVedtak, historicFolk } = args;
  const [voteringer, participationMap] = await Promise.all([
    args.voteringer != null ? Promise.resolve(args.voteringer) : fetchSakVoteringer(sakId).catch(() => []),
    getParticipationTotalsBatch([sakId]),
  ]);

  const stanceFolk = participationToFolkCounts(participationMap[sakId]);

  let pollBundle: {
    id: string;
    totals: Awaited<ReturnType<typeof getPollTotals>>;
    votingOpen: boolean;
    hasVoted: boolean;
  } | null = null;

  try {
    const poll = await findPublicPollForIssue(sakId);
    if (poll) {
      const supabase = await getServerSupabase();
      const totals = await getPollTotals(poll.id, supabase);
      const votingOpen = isPollVotingOpen(poll);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const voteState = user
        ? await getUserPollVote(user.id, poll.id).catch(() => ({ hasVoted: false, vote: null }))
        : { hasVoted: false, vote: null };
      pollBundle = {
        id: poll.id,
        totals,
        votingOpen,
        hasVoted: voteState.hasVoted,
      };
    }
  } catch {
    pollBundle = null;
  }

  const model = buildSakFolkVsStortingetView({
    folk: historicFolk,
    voteringer,
    sakVedtak,
    poll: pollBundle,
  });

  return { model, stanceFolk };
}
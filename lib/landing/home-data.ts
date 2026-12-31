import { redactPublicFolkChoiceFields } from '@/lib/public-aggregate/folk-public-output';
import { publicAggregateMeetsThreshold } from '@/lib/public-aggregate/threshold';
import { redactPollTotalsForViewer } from '@/lib/polls/poll-distribution-reveal';
import {
  getPollTotals,
  getUserPollVote,
  isPollVotingOpen,
  listOpenPolls,
} from '@/lib/polls/service';
import type { PollChoice, PollRecord, PollTotals } from '@/lib/polls/types';
import { getServerSupabase } from '@/lib/supabase-server';
import { listPublicResearchTopics } from '@/lib/research-topics/public-service';
import type { PublicResearchTopicListItem } from '@/lib/research-topics/public-map';
import { getPopularSaker } from '@/lib/stortinget-saker-cache';
import type { LandingIssue } from '@/components/landing-popular-issues';
import { formatLandingPollDeadline } from '@/lib/landing/display-time';

export type LandingOpenPollsSnapshot = {
  openCount: number;
  nearestClosesAt: string | null;
  nearestDeadlineLabel: string | null;
  /** Sum of votes on open polls — only set when total ≥ MIN_PUBLIC_AGGREGATE_N. */
  publicVoteCount: number | null;
};

export type LandingHeroOpenPoll = {
  pollId: string;
  title: string;
  closesAt: string | null;
  deadlineLabel: string | null;
  initialTotals: PollTotals;
  initialVote: PollChoice | null;
  totalsLoadError: boolean;
};

export type LandingOpenPollsPayload = {
  snapshot: LandingOpenPollsSnapshot;
  heroPoll: LandingHeroOpenPoll | null;
};

/** Åpen avstemning med nærmest frist; uten frist velges første i listen. */
export function pickNearestOpenPoll(openPolls: PollRecord[], now = Date.now()): PollRecord | null {
  if (!openPolls.length) return null;

  let nearest: PollRecord | null = null;
  let nearestMs = Infinity;
  let withoutDeadline: PollRecord | null = null;

  for (const poll of openPolls) {
    if (!poll.closesAt) {
      withoutDeadline ??= poll;
      continue;
    }
    const ms = new Date(poll.closesAt).getTime();
    if (Number.isNaN(ms) || ms <= now) continue;
    if (ms < nearestMs) {
      nearestMs = ms;
      nearest = poll;
    }
  }

  return nearest ?? withoutDeadline ?? openPolls[0] ?? null;
}

export function computeLandingOpenPollsSnapshot(
  openPolls: PollRecord[],
  totalsByPollId: Record<string, number>,
  now = Date.now(),
): LandingOpenPollsSnapshot {
  if (!openPolls.length) {
    return {
      openCount: 0,
      nearestClosesAt: null,
      nearestDeadlineLabel: null,
      publicVoteCount: null,
    };
  }

  let nearestClosesAt: string | null = null;
  let nearestMs = Infinity;
  for (const poll of openPolls) {
    if (!poll.closesAt) continue;
    const ms = new Date(poll.closesAt).getTime();
    if (ms > now && ms < nearestMs) {
      nearestMs = ms;
      nearestClosesAt = poll.closesAt;
    }
  }

  const voteSum = openPolls.reduce((acc, poll) => acc + (totalsByPollId[poll.id] ?? 0), 0);
  const publicVoteCount = publicAggregateMeetsThreshold(voteSum) ? voteSum : null;

  return {
    openCount: openPolls.length,
    nearestClosesAt,
    nearestDeadlineLabel: nearestClosesAt ? formatLandingPollDeadline(nearestClosesAt, now) : null,
    publicVoteCount,
  };
}

export async function fetchLandingOpenPollsSnapshot(): Promise<LandingOpenPollsSnapshot | null> {
  const payload = await fetchLandingOpenPollsPayload();
  return payload?.snapshot ?? null;
}

export async function fetchLandingOpenPollsPayload(): Promise<LandingOpenPollsPayload | null> {
  try {
    // Nyeste 40 rader (open+closed i kilden); filtreres til faktisk åpne. Teller capes ved høyt volum.
    const polls = await listOpenPolls(40);
    const openPolls = polls.filter((poll) => isPollVotingOpen(poll));
    const supabase = await getServerSupabase();
    const totalsEntries = await Promise.all(
      openPolls.map(async (poll) => {
        try {
          const totals = await getPollTotals(poll.id, supabase);
          return { id: poll.id, total: totals.total, totals, error: false as const };
        } catch {
          return {
            id: poll.id,
            total: 0,
            totals: { ja: 0, nei: 0, blank: 0, total: 0 } satisfies PollTotals,
            error: true as const,
          };
        }
      }),
    );
    const totalsByPollId = Object.fromEntries(
      totalsEntries.map((entry) => [entry.id, entry.total]),
    ) as Record<string, number>;
    const snapshot = computeLandingOpenPollsSnapshot(openPolls, totalsByPollId);

    const featured = pickNearestOpenPoll(openPolls);
    if (!featured) {
      return { snapshot, heroPoll: null };
    }

    const featuredTotals = totalsEntries.find((entry) => entry.id === featured.id);
    let rawTotals = featuredTotals?.totals ?? { ja: 0, nei: 0, blank: 0, total: 0 };
    const totalsLoadError = featuredTotals?.error ?? true;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    const voteState = user
      ? await getUserPollVote(user.id, featured.id).catch(() => ({
          hasVoted: false,
          vote: null as PollChoice | null,
        }))
      : { hasVoted: false, vote: null as PollChoice | null };

    const initialTotals = redactPollTotalsForViewer(
      rawTotals,
      true,
      voteState.hasVoted,
    );

    const heroPoll: LandingHeroOpenPoll = {
      pollId: featured.id,
      title: featured.title,
      closesAt: featured.closesAt,
      deadlineLabel: featured.closesAt
        ? formatLandingPollDeadline(featured.closesAt)
        : snapshot.nearestDeadlineLabel,
      initialTotals,
      initialVote: voteState.vote,
      totalsLoadError,
    };

    return { snapshot, heroPoll };
  } catch (error) {
    console.error('[landing] fetchLandingOpenPollsPayload failed', error);
    return null;
  }
}

export async function fetchLandingResearchTopics(
  limit = 3,
): Promise<{ topics: PublicResearchTopicListItem[]; failed: boolean }> {
  try {
    const topics = await listPublicResearchTopics(limit);
    return { topics, failed: false };
  } catch (error) {
    console.error('[landing] fetchLandingResearchTopics failed', error);
    return { topics: [], failed: true };
  }
}

function mapPopularSakerToLandingIssues(limit: number): Promise<LandingIssue[]> {
  return getPopularSaker(limit).then((popular) =>
    popular.map((issue) => ({
      id: issue.id,
      title: issue.title,
      summary: issue.summary,
      category: issue.category,
      date: issue.date,
      votes: redactPublicFolkChoiceFields({
        for: issue.votes.for,
        against: issue.votes.against,
        abstain: issue.votes.abstain,
        total: issue.votes.total,
      }),
    })),
  );
}

export async function fetchLandingPopularIssues(
  limit = 6,
): Promise<{ issues: LandingIssue[]; failed: boolean }> {
  try {
    const issues = await mapPopularSakerToLandingIssues(limit);
    return { issues, failed: false };
  } catch (error) {
    console.error('[landing] fetchLandingPopularIssues failed', error);
    return { issues: [], failed: true };
  }
}
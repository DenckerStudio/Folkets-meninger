import 'server-only';

import { buildGovernmentStatsSnapshot } from '@/lib/government-stats/snapshot';
import { fetchActiveSupportPool } from '@/lib/stemme-plus/support-pool-fetch';
import { publicPollBallotInitialTotals } from '@/lib/public-aggregate/poll-ballot-public-totals';
import { getPollTotals, getPollTotalsByFylke, getPublicPollById, listOpenPolls } from '@/lib/polls/service';
import { isPollVotingOpen } from '@/lib/polls/format';
import { getServiceSupabase } from '@/lib/supabase';
import { fetchPublicInsightSummary, type PublicInsightSummary } from '@/lib/innsikt/public-insight-summary';
import { loadInnsiktFolkVsStortingetRows, type InnsiktFolkVsStortingetRow } from '@/lib/innsikt/folk-vs-stortinget-rows';
import { loadUmamiWeeklyVisitors, type UmamiWeeklyVisitorsResult } from '@/lib/innsikt/umami-weekly-visitors';
import { mapFylkeTotalsForInnsikt, type InnsiktFylkeDisplayRow } from '@/lib/innsikt/privacy';
import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';
import type { GovernmentStatsSnapshot } from '@/lib/government-stats/snapshot';
import type { PollTotals } from '@/lib/polls/types';

export type InnsiktFolkMenerPollCard = {
  pollId: string;
  title: string;
  issueId: string | null;
  totals: PollTotals;
  votingOpen: boolean;
};

export type InnsiktPollFylkeSection = {
  pollId: string;
  title: string;
  byFylke: InnsiktFylkeDisplayRow[];
};

export type InnsiktPageData = {
  generatedAt: string;
  historicSnapshot: GovernmentStatsSnapshot;
  summary: PublicInsightSummary | null;
  supportPool: ActiveSupportPool | null;
  supportPoolError: boolean;
  folkMenerPolls: InnsiktFolkMenerPollCard[];
  folkVsStortinget: InnsiktFolkVsStortingetRow[];
  pollFylkeSections: InnsiktPollFylkeSection[];
  umamiWeekly: UmamiWeeklyVisitorsResult;
};

async function loadFolkMenerPollCards(
  summary: PublicInsightSummary | null,
): Promise<InnsiktFolkMenerPollCard[]> {
  const fromSummary = summary?.folkMenerNow.openPolls ?? [];
  const pollIds = new Set(fromSummary.map((poll) => poll.pollId));

  if (pollIds.size === 0) {
    try {
      const open = (await listOpenPolls(8)).filter((poll) => isPollVotingOpen(poll));
      for (const poll of open.slice(0, 4)) {
        pollIds.add(poll.id);
        fromSummary.push({ pollId: poll.id, title: poll.title, issueId: poll.stortingetIssueId });
      }
    } catch {
      // feiltolerant
    }
  }

  const cards: InnsiktFolkMenerPollCard[] = [];
  for (const poll of fromSummary.slice(0, 4)) {
    try {
      // Summary IDs can be stale. Only a verified public poll may be treated as ended.
      const record = await getPublicPollById(poll.pollId);
      if (!record) continue;
      const votingOpen = isPollVotingOpen(record);
      const raw = await getPollTotals(poll.pollId);
      cards.push({
        pollId: poll.pollId,
        title: poll.title,
        issueId: poll.issueId,
        totals: publicPollBallotInitialTotals(raw, votingOpen, false),
        votingOpen,
      });
    } catch {
      // skip enkeltpoll
    }
  }
  return cards;
}

async function loadPollFylkeSections(
  pollCards: InnsiktFolkMenerPollCard[],
): Promise<InnsiktPollFylkeSection[]> {
  const sections: InnsiktPollFylkeSection[] = [];
  for (const poll of pollCards.filter((card) => !card.votingOpen).slice(0, 2)) {
    try {
      const byFylke = await getPollTotalsByFylke(poll.pollId);
      if (!byFylke.length) continue;
      sections.push({
        pollId: poll.pollId,
        title: poll.title,
        byFylke: mapFylkeTotalsForInnsikt(byFylke),
      });
    } catch {
      // skip
    }
  }
  return sections;
}

export async function loadInnsiktPageData(): Promise<InnsiktPageData> {
  const [historicSnapshot, summary, umamiWeekly] = await Promise.all([
    buildGovernmentStatsSnapshot({ limit: 80 }),
    fetchPublicInsightSummary(),
    loadUmamiWeeklyVisitors(),
  ]);

  let supportPool: ActiveSupportPool | null = null;
  let supportPoolError = false;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const supabase = getServiceSupabase();
      supportPool = await fetchActiveSupportPool(supabase);
    } catch {
      supportPoolError = true;
    }
  }

  const folkMenerPolls = await loadFolkMenerPollCards(summary);
  const pollFylkeSections = await loadPollFylkeSections(folkMenerPolls);
  const folkVsStortinget = await loadInnsiktFolkVsStortingetRows(
    summary?.alignmentIssueIds ?? [],
    4,
  );

  const generatedAt = summary?.generatedAt ?? historicSnapshot.generatedAt;

  return {
    generatedAt,
    historicSnapshot,
    summary,
    supportPool,
    supportPoolError,
    folkMenerPolls,
    folkVsStortinget,
    pollFylkeSections,
    umamiWeekly,
  };
}
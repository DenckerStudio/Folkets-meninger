import 'server-only';

import { buildSakFolkVsStortingetView } from '@/lib/sak/folk-vs-stortinget-view';
import { getParticipationTotalsBatch } from '@/lib/issue-participation-totals';
import { publicPollBallotInitialTotals } from '@/lib/public-aggregate/poll-ballot-public-totals';
import {
  findPublicPollForIssue,
  getPollTotals,
} from '@/lib/polls/service';
import { isPollVotingOpen } from '@/lib/polls/format';
import { getCachedSakDetail } from '@/lib/stortinget-detail-cache.server';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import type { SakFolkVsStortingetViewModel } from '@/lib/sak/folk-vs-stortinget-view';

export type InnsiktFolkVsStortingetRow = {
  issueId: string;
  title: string;
  model: SakFolkVsStortingetViewModel;
};

export async function loadInnsiktFolkVsStortingetRows(
  issueIds: string[],
  limit = 4,
): Promise<InnsiktFolkVsStortingetRow[]> {
  const ids = issueIds.slice(0, limit);
  if (!ids.length) return [];

  const [stanceTotals, details] = await Promise.all([
    getParticipationTotalsBatch(ids),
    Promise.all(ids.map((id) => getCachedSakDetail(id))),
  ]);

  const rows: InnsiktFolkVsStortingetRow[] = [];

  for (let index = 0; index < ids.length; index += 1) {
    const issueId = ids[index]!;
    const detail = details[index];
    if (!detail) continue;

    const folk = stanceTotals[issueId] ?? { for: 0, against: 0, abstain: 0, total: 0 };
    const voteringer = await fetchSakVoteringer(issueId);
    const sakVedtak = {
      kortvedtak: detail.kortvedtak ?? null,
      vedtakstekst: detail.vedtakstekst ?? null,
    };

    let pollBundle: {
      id: string;
      totals: Awaited<ReturnType<typeof getPollTotals>>;
      votingOpen: boolean;
      hasVoted: boolean;
    } | null = null;

    try {
      const poll = await findPublicPollForIssue(issueId);
      if (poll) {
        const rawTotals = await getPollTotals(poll.id);
        const votingOpen = isPollVotingOpen(poll);
        pollBundle = {
          id: poll.id,
          totals: publicPollBallotInitialTotals(rawTotals, votingOpen, false),
          votingOpen,
          hasVoted: false,
        };
      }
    } catch {
      pollBundle = null;
    }

    const title =
      detail.korttittel?.trim() ||
      detail.tittel?.trim() ||
      `Sak ${issueId}`;

    const model = buildSakFolkVsStortingetView({
      folk: { for: folk.for, against: folk.against, abstain: folk.abstain, total: folk.total },
      voteringer,
      sakVedtak,
      poll: pollBundle,
    });

    if (model.emptyMessage) continue;

    rows.push({ issueId, title, model });
  }

  return rows;
}
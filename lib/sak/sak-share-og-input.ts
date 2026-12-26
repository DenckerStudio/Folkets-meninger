import { buildAlignmentComparison } from '@/lib/alignment/score';
import type { FolkVoteCounts, SakVotering } from '@/lib/alignment/types';
import type { SakVedtakContext } from '@/lib/alignment/sak-vedtak';
import { publicAggregateMeetsThreshold } from '@/lib/public-aggregate/threshold';
import { folkVoteTotal, publicFolkPercents } from '@/lib/public-aggregate/folk-public-output';
import { pollDistributionRevealAllowed } from '@/lib/polls/poll-distribution-reveal';
import type { PollTotals } from '@/lib/polls/types';
import { formatPollOgResultsLine, showPollOgProportionalBar } from '@/lib/polls/share-og-bar';
import { classifySakKind, getSakKindLabel } from '@/lib/stortinget-sak-presentation';
import { getSakTreatmentLabel, type SakTreatmentStatus } from '@/lib/sak-status';
import { clampOgText, type ShareOgInput, type ShareOgStat } from '@/lib/seo/share-og';
export const SAK_OG_VOTE_CTA = 'Hva mener du? Stem på saken';

export type SakShareOgContext = {
  title: string;
  category: string | null;
  status: SakTreatmentStatus;
  sakKind: ReturnType<typeof classifySakKind> | null;
  folk: FolkVoteCounts;
  voteringer: readonly SakVotering[];
  sakVedtak: SakVedtakContext;
  poll?: { totals: PollTotals; votingOpen: boolean; hasVoted: boolean } | null;
};

function stanceOgStats(folk: FolkVoteCounts): ShareOgStat[] | null {
  const total = folkVoteTotal(folk);
  if (!publicAggregateMeetsThreshold(total)) return null;
  const { folkForPercent, folkAgainstPercent } = publicFolkPercents(folk, total);
  return [
    { label: 'Enig', value: `${folkForPercent} %`, color: '#10b981' },
    { label: 'Uenig', value: `${folkAgainstPercent} %`, color: '#ba0c2f' },
  ];
}

function stortingetOgStats(
  comparison: ReturnType<typeof buildAlignmentComparison>,
): ShareOgStat[] | null {
  if (comparison.stortingetForPercent == null || comparison.stortingetAgainstPercent == null) {
    return null;
  }
  return [
    {
      label: comparison.stortingetBarLabels.for,
      value: `${comparison.stortingetForPercent} %`,
      color: '#10b981',
    },
    {
      label: comparison.stortingetBarLabels.against,
      value: `${comparison.stortingetAgainstPercent} %`,
      color: '#ba0c2f',
    },
  ];
}

function pollOgStats(totals: PollTotals): ShareOgStat[] | null {
  if (totals.total <= 0 || !showPollOgProportionalBar(totals)) return null;
  const total = totals.total;
  const pct = (n: number) => (total > 0 ? `${Math.round((n / total) * 100)} %` : '0 %');
  return [
    { label: 'Nei', value: pct(totals.nei), color: '#ba0c2f' },
    { label: 'Blank', value: pct(totals.blank), color: '#e5e7eb' },
    { label: 'Ja', value: pct(totals.ja), color: '#0a3d9e' },
  ];
}

/** Builds ShareOg card input for sak /opengraph-image (no fabricated numbers). */
export function buildSakShareOgInput(ctx: SakShareOgContext): ShareOgInput {
  const title = clampOgText(ctx.title, 160);
  const comparison = buildAlignmentComparison(ctx.folk, [...ctx.voteringer], ctx.sakVedtak);
  const poll = ctx.poll ?? null;

  const showPoll =
    poll != null && pollDistributionRevealAllowed(poll.votingOpen, poll.hasVoted, poll.totals);

  let stats: ShareOgStat[] = [];
  let footer = 'folkets-meninger.no';

  if (showPoll && poll) {
    const pollStats = pollOgStats(poll.totals);
    if (pollStats) {
      stats = pollStats;
      footer = `Folket: ${formatPollOgResultsLine(poll.totals)}`;
    } else if (poll.totals.total > 0) {
      footer = `Folket: ${formatPollOgResultsLine(poll.totals)}`;
    } else {
      footer = SAK_OG_VOTE_CTA;
    }
  } else {
    const folkStats = stanceOgStats(ctx.folk);
    const stStats = stortingetOgStats(comparison);
    if (folkStats && stStats) {
      stats = [...folkStats, ...stStats.slice(0, 2)];
      footer = 'Folket vs. Stortinget på folkets-meninger.no';
    } else if (folkStats) {
      stats = folkStats;
      footer = 'Holdninger i Folkets Meninger';
    } else if (stStats) {
      stats = stStats;
      footer = 'Stortingets votering';
    } else {
      footer = SAK_OG_VOTE_CTA;
    }
  }

  const pills: ShareOgInput['pills'] = [];
  if (ctx.sakKind) {
    pills.push({ label: getSakKindLabel(ctx.sakKind), tone: 'neutral' });
  }
  if (ctx.category?.trim()) {
    pills.push({ label: clampOgText(ctx.category.trim(), 48), tone: 'accent' });
  }
  pills.push({
    label: getSakTreatmentLabel(ctx.status),
    tone: ctx.status === 'closed' || ctx.status === 'pending' ? 'neutral' : 'positive',
  });

  return {
    eyebrow: 'Stortingssak',
    title,
    description: comparison.headline && stats.length > 0 ? clampOgText(comparison.headline, 140) : null,
    pills: pills.slice(0, 3),
    stats: stats.slice(0, 4),
    footer,
  };
}

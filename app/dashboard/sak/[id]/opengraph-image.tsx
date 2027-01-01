import { notFound } from 'next/navigation';
import { getHistoricalPollTheme } from '@/lib/polls/historical-background';
import { getSakPageBundle } from '@/lib/stortinget-page-bundle.server';
import { classifySakKind } from '@/lib/stortinget-sak-presentation';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import { getParticipationTotalsBatch } from '@/lib/issue-participation-totals';
import { redactPublicFolkChoiceFields } from '@/lib/public-aggregate/folk-public-output';
import { isPollVotingOpen } from '@/lib/polls/format';
import { findPublicPollForIssue, getPollTotals } from '@/lib/polls/service';
import { buildSakShareOgInput } from '@/lib/sak/sak-share-og-input';
import {
  renderShareOgFallback,
  renderShareOgImage,
  SHARE_OG_CONTENT_TYPE,
  SHARE_OG_SIZE,
} from '@/lib/seo/share-og';

/** Keep in sync with SHARE_OG_REVALIDATE_SECONDS (Next.js requires a literal here). */
export const revalidate = 300;

export const alt = 'Stortingssak på Folkets Meninger';
export const size = SHARE_OG_SIZE;
export const contentType = SHARE_OG_CONTENT_TYPE;

type ImageProps = {
  params: Promise<{ id: string }>;
};

export default async function Image({ params }: ImageProps) {
  const { id } = await params;
  let bundle: Awaited<ReturnType<typeof getSakPageBundle>>;
  try {
    bundle = await getSakPageBundle(id);
  } catch (error) {
    console.error('sak opengraph-image:', error instanceof Error ? error.message : error);
    return await renderShareOgFallback('Stortingssak');
  }
  if (!bundle) notFound();

  const { sak, detail } = bundle;
  const historicalTheme = getHistoricalPollTheme(sak.id, detail.tittel || sak.summary);
  if (historicalTheme) return await renderShareOgFallback(`Historisk temasak: ${historicalTheme.title}`);
  const title = (detail.korttittel || detail.tittel || sak.title || 'Stortingssak').trim();
  const kind =
    sak.sakKind ??
    classifySakKind({
      henvisning: sak.henvisning ?? detail.henvisning ?? null,
      dokumentgruppe: typeof detail.dokumentgruppe === 'number' ? detail.dokumentgruppe : null,
    });

  const [voteringer, participationMap, poll] = await Promise.all([
    fetchSakVoteringer(sak.id).catch(() => []),
    getParticipationTotalsBatch([sak.id]),
    findPublicPollForIssue(sak.id).catch(() => null),
  ]);

  const participation = participationMap[sak.id];
  const folk = redactPublicFolkChoiceFields({
    for: participation?.for ?? 0,
    against: participation?.against ?? 0,
    abstain: participation?.abstain ?? 0,
    total: participation?.total ?? 0,
  });

  let pollContext: { totals: Awaited<ReturnType<typeof getPollTotals>>; votingOpen: boolean; hasVoted: false } | null =
    null;
  if (poll) {
    const totals = await getPollTotals(poll.id).catch(() => ({ ja: 0, nei: 0, blank: 0, total: 0 }));
    pollContext = {
      totals,
      votingOpen: isPollVotingOpen(poll),
      hasVoted: false,
    };
  }

  const input = buildSakShareOgInput({
    title,
    category: sak.category ?? null,
    status: sak.status,
    sakKind: kind,
    folk,
    voteringer,
    sakVedtak: {
      kortvedtak: detail.kortvedtak ?? null,
      vedtakstekst: detail.vedtakstekst ?? null,
    },
    poll: pollContext,
  });

  return await renderShareOgImage(input);
}

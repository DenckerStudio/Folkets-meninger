import type { OpinionListItem } from '@/lib/opinions/types';

/** Når et tema har minst så mange brukerinnlegg, sorteres systeminnlegg under brukerinnlegg. */
export const USER_OPINIONS_BEFORE_SYSTEM_THRESHOLD = 3;

export type OpinionListSortMode = 'newest' | 'engagement';

export function opinionTopicKey(opinion: Pick<OpinionListItem, 'stortingetIssueId'>): string {
  return opinion.stortingetIssueId?.trim() || '__no_issue__';
}

export function countUserOpinionsByTopic(
  opinions: Pick<OpinionListItem, 'stortingetIssueId' | 'systemGenerated'>[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const opinion of opinions) {
    if (opinion.systemGenerated) continue;
    const key = opinionTopicKey(opinion);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

function compareOpinionsWithinTier(
  a: OpinionListItem,
  b: OpinionListItem,
  sortMode: OpinionListSortMode,
): number {
  if (sortMode === 'engagement') {
    const byEngagement = b.counts.total - a.counts.total;
    if (byEngagement !== 0) return byEngagement;
  }
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

/**
 * Avtrapping: systeminnlegg løftes når temaet har færre enn {@link USER_OPINIONS_BEFORE_SYSTEM_THRESHOLD}
 * brukerinnlegg; ellers kommer brukerinnlegg først og systeminnlegg under (kronologi/engasjement innenfor hver gruppe).
 */
export function systemOpinionSortTier(
  opinion: Pick<OpinionListItem, 'stortingetIssueId' | 'systemGenerated'>,
  userCountsByTopic: Map<string, number>,
): number {
  if (!opinion.systemGenerated) return 0;
  const userCount = userCountsByTopic.get(opinionTopicKey(opinion)) ?? 0;
  if (userCount < USER_OPINIONS_BEFORE_SYSTEM_THRESHOLD) return -1;
  return 1;
}

export function sortOpinionsWithSystemTapering(
  opinions: OpinionListItem[],
  sortMode: OpinionListSortMode,
  userCountsByTopic: Map<string, number> = countUserOpinionsByTopic(opinions),
): OpinionListItem[] {
  return [...opinions].sort((a, b) => {
    const tierDiff =
      systemOpinionSortTier(a, userCountsByTopic) - systemOpinionSortTier(b, userCountsByTopic);
    if (tierDiff !== 0) return tierDiff;
    return compareOpinionsWithinTier(a, b, sortMode);
  });
}
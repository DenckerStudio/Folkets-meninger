import { maxActivityIso } from '@/lib/freshness/time';

/** Siste brukeraktivitet på sak: holdninger (issue_stances) + evt. legacy citizen_votes. */
export function mergeLatestUserOpinionAt(
  latestStanceUpdatedAt: string | null | undefined,
  latestLegacyVoteCreatedAt: string | null | undefined,
): string | null {
  return maxActivityIso([latestStanceUpdatedAt ?? null, latestLegacyVoteCreatedAt ?? null]);
}
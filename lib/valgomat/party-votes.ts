import type { PartyStance } from '@/lib/stortinget-votering-rag';
import { fetchPartyStancesForVoteringId } from '@/lib/stortinget-votering-rag';
import { fetchSakVoteringer, pickPrimaryVotering } from '@/lib/stortinget-voteringer';
import { isValgomatPartyVoteIssueId, normalizeValgomatIssueId } from '@/lib/valgomat/issue-id';

export type SakPartyVoteContext = {
  stortinget_issue_id: string;
  votering_id: string;
  votering_tema: string;
  party_stances: Record<string, PartyStance>;
};

const DEFAULT_BATCH_CONCURRENCY = 5;

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const out: R[] = new Array(items.length);
  let index = 0;

  async function worker(): Promise<void> {
    while (index < items.length) {
      const current = index;
      index += 1;
      out[current] = await fn(items[current]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );
  return out;
}

/** Primary substantive votering per sak — same ranking as alignment/chat surfaces. */
export async function fetchPrimaryPartyVotesForSak(
  stortingetIssueId: string,
): Promise<SakPartyVoteContext | null> {
  const normalizedId = normalizeValgomatIssueId(stortingetIssueId);
  if (!normalizedId || !isValgomatPartyVoteIssueId(normalizedId)) return null;

  const voteringer = await fetchSakVoteringer(normalizedId);
  const primary = pickPrimaryVotering(voteringer);
  if (!primary || typeof primary.votering_id !== 'number') return null;

  const voteringId = String(primary.votering_id);
  const partyStances = await fetchPartyStancesForVoteringId(voteringId);
  if (!partyStances) return null;

  return {
    stortinget_issue_id: normalizedId,
    votering_id: voteringId,
    votering_tema: primary.votering_tema?.trim() || 'Votering',
    party_stances: partyStances,
  };
}

export async function batchFetchPrimaryPartyVotesForIssues(
  issueIds: string[],
  concurrency = DEFAULT_BATCH_CONCURRENCY,
): Promise<SakPartyVoteContext[]> {
  const uniqueComparable = [
    ...new Set(
      issueIds
        .map((id) => normalizeValgomatIssueId(id))
        .filter((id): id is string => Boolean(id && isValgomatPartyVoteIssueId(id))),
    ),
  ];

  const results = await mapWithConcurrency(uniqueComparable, concurrency, (id) =>
    fetchPrimaryPartyVotesForSak(id),
  );

  return results.filter((row): row is SakPartyVoteContext => row !== null);
}
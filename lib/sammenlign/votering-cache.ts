import type { SakVotering } from '@/lib/alignment/types';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import { fetchVoteringsresultatRows } from '@/lib/sammenlign/votering-results';

export type SammenlignVoteringCache = {
  voteringerByIssue: Map<string, SakVotering[]>;
  rowsByVoteringId: Map<string, Awaited<ReturnType<typeof fetchVoteringsresultatRows>>>;
};

export function createSammenlignVoteringCache(): SammenlignVoteringCache {
  return {
    voteringerByIssue: new Map(),
    rowsByVoteringId: new Map(),
  };
}

export async function getSakVoteringerCached(
  cache: SammenlignVoteringCache,
  issueId: string,
): Promise<SakVotering[]> {
  const hit = cache.voteringerByIssue.get(issueId);
  if (hit) return hit;
  const rows = await fetchSakVoteringer(issueId);
  cache.voteringerByIssue.set(issueId, rows);
  return rows;
}

export async function getVoteringsresultatRowsCached(
  cache: SammenlignVoteringCache,
  voteringId: string,
): Promise<Awaited<ReturnType<typeof fetchVoteringsresultatRows>>> {
  const hit = cache.rowsByVoteringId.get(voteringId);
  if (hit) return hit;
  const rows = await fetchVoteringsresultatRows(voteringId);
  cache.rowsByVoteringId.set(voteringId, rows);
  return rows;
}
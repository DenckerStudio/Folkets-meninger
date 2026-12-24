import type { SakVotering } from '@/lib/alignment/types';
import type { VoteringsresultatRow } from '@/lib/sammenlign/votering-results';
import { stortingetUrl, type StortingetFormat } from '@/lib/stortinget-utils';
import type { SammenlignVoteringCache } from '@/lib/sammenlign/votering-cache';

export type PartikartetVoteFetchStats = {
  sakVoteringerAttempts: number;
  sakVoteringerFailures: number;
  voteringsresultatAttempts: number;
  voteringsresultatFailures: number;
};

export function createPartikartetVoteFetchStats(): PartikartetVoteFetchStats {
  return {
    sakVoteringerAttempts: 0,
    sakVoteringerFailures: 0,
    voteringsresultatAttempts: 0,
    voteringsresultatFailures: 0,
  };
}

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 350;
const PARTIKARTET_VOTE_FETCH_CONCURRENCY = 4;

export { PARTIKARTET_VOTE_FETCH_CONCURRENCY };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry<T>(fn: () => Promise<{ value: T; failed: boolean }>): Promise<{ value: T; failed: boolean }> {
  let last: { value: T; failed: boolean } = { value: [] as T, failed: true };
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    last = await fn();
    if (!last.failed) return last;
    if (attempt < MAX_ATTEMPTS - 1) {
      await sleep(BASE_DELAY_MS * 2 ** attempt);
    }
  }
  return last;
}

async function fetchSakVoteringerOnce(sakId: string): Promise<{ value: SakVotering[]; failed: boolean }> {
  try {
    const res = await fetch(
      stortingetUrl('/eksport/voteringer', { sakid: sakId, format: 'json' satisfies StortingetFormat }),
      { next: { revalidate: 3600 } },
    );
    if (!res.ok) return { value: [], failed: true };
    const json = (await res.json()) as { sak_votering_liste?: SakVotering[] | null };
    const list = Array.isArray(json.sak_votering_liste)
      ? json.sak_votering_liste.filter((v) => typeof v.votering_id === 'number')
      : [];
    return { value: list, failed: false };
  } catch {
    return { value: [], failed: true };
  }
}

async function fetchVoteringsresultatRowsOnce(
  voteringId: string,
): Promise<{ value: VoteringsresultatRow[]; failed: boolean }> {
  try {
    const res = await fetch(
      stortingetUrl('/eksport/voteringsresultat', {
        voteringid: voteringId,
        format: 'json' satisfies StortingetFormat,
      }),
      { next: { revalidate: 3600 } },
    );
    if (!res.ok) return { value: [], failed: true };
    const data = (await res.json()) as { voteringsresultat_liste?: VoteringsresultatRow[] };
    return { value: data.voteringsresultat_liste ?? [], failed: false };
  } catch {
    return { value: [], failed: true };
  }
}

/**
 * Prefer rows already present in the in-request cache (e.g. warmed from another code path),
 * otherwise call Stortinget with retry/backoff and track upstream health.
 */
export async function getSakVoteringerForPartikartet(
  cache: SammenlignVoteringCache,
  issueId: string,
  stats: PartikartetVoteFetchStats,
): Promise<SakVotering[]> {
  const hit = cache.voteringerByIssue.get(issueId);
  if (hit) return hit;

  stats.sakVoteringerAttempts += 1;
  const { value, failed } = await withRetry(() => fetchSakVoteringerOnce(issueId));
  if (failed) stats.sakVoteringerFailures += 1;
  cache.voteringerByIssue.set(issueId, value);
  return value;
}

export async function getVoteringsresultatRowsForPartikartet(
  cache: SammenlignVoteringCache,
  voteringId: string,
  stats: PartikartetVoteFetchStats,
): Promise<VoteringsresultatRow[]> {
  const hit = cache.rowsByVoteringId.get(voteringId);
  if (hit) return hit;

  stats.voteringsresultatAttempts += 1;
  const { value, failed } = await withRetry(() => fetchVoteringsresultatRowsOnce(voteringId));
  if (failed) stats.voteringsresultatFailures += 1;
  cache.rowsByVoteringId.set(voteringId, value);
  return value;
}
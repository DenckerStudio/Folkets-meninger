import 'server-only';

import type { SakVotering } from '@/lib/alignment/types';
import {
  type PartikartetBaseEvaluation,
  partikartetPayloadFromBase,
  type PartikartetVoteringRecord,
} from '@/lib/partikartet/compute-core';
import { loadPartikartetFilterOptions, loadPartikartetIssueCorpus } from '@/lib/partikartet/issue-corpus';
import type { PartikartetFilters } from '@/lib/partikartet/filters';
import { compactPartyVotesFromRows } from '@/lib/partikartet/compact-votes';
import { createSammenlignVoteringCache } from '@/lib/sammenlign/votering-cache';
import {
  isProtocolVotering,
  pickPrimaryVotering,
  sakVoteringTimeMs,
} from '@/lib/stortinget-voteringer';
import type {
  PartikartetPairDetail,
  PartikartetPartyRankings,
  PartikartetPayload,
  PartikartetVoteExample,
} from '@/lib/partikartet/types';
import {
  createPartikartetVoteFetchStats,
  getSakVoteringerForPartikartet,
  getVoteringsresultatRowsForPartikartet,
  PARTIKARTET_VOTE_FETCH_CONCURRENCY,
  type PartikartetVoteFetchStats,
} from '@/lib/partikartet/vote-fetch';

export type {
  PartikartetPairDetail,
  PartikartetPartyRankings,
  PartikartetPayload,
  PartikartetVoteExample,
} from '@/lib/partikartet/types';

export type {
  PartikartetBaseEvaluation,
  PartikartetVoteringRecord,
} from '@/lib/partikartet/compute-core';

export {
  buildPartikartetMatrixFromRecords,
  buildPartikartetPairDetail,
  isPartikartetBaseCacheable,
  partikartetPayloadFromBase,
} from '@/lib/partikartet/compute-core';

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R | null>,
): Promise<R[]> {
  const out: R[] = [];
  let index = 0;
  async function worker(): Promise<void> {
    while (index < items.length) {
      const current = index;
      index += 1;
      const result = await fn(items[current]);
      if (result) out.push(result);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

async function resolvePrimaryVotering(
  issueId: string,
  sakTitle: string,
  cache: ReturnType<typeof createSammenlignVoteringCache>,
  stats: PartikartetVoteFetchStats,
): Promise<PartikartetVoteringRecord | null> {
  const voteringer = await getSakVoteringerForPartikartet(cache, issueId, stats);
  const substantive = voteringer.filter((v) => !isProtocolVotering(v));
  const primary = pickPrimaryVotering(substantive.length > 0 ? substantive : voteringer);
  if (!primary || typeof primary.votering_id !== 'number') return null;

  const voteringId = String(primary.votering_id);
  const rows = await getVoteringsresultatRowsForPartikartet(cache, voteringId, stats);
  if (rows.length === 0) return null;

  const ms = sakVoteringTimeMs(primary as SakVotering);
  return {
    issueId,
    sakTitle,
    voteringId,
    voteringTema: primary.votering_tema?.trim() || 'Votering',
    votedAtIso: ms ? new Date(ms).toISOString() : null,
    votes: compactPartyVotesFromRows(rows),
  };
}

export async function computePartikartetBaseEvaluation(
  filters: PartikartetFilters,
): Promise<PartikartetBaseEvaluation> {
  const cache = createSammenlignVoteringCache();
  const stats = createPartikartetVoteFetchStats();
  const [corpus, filterOptions] = await Promise.all([
    loadPartikartetIssueCorpus(filters),
    loadPartikartetFilterOptions(),
  ]);

  const records = await mapWithConcurrency(corpus.issues, PARTIKARTET_VOTE_FETCH_CONCURRENCY, (issue) =>
    resolvePrimaryVotering(issue.issueId, issue.title, cache, stats),
  );

  return {
    filters,
    filterOptions,
    records,
    issuesScanned: corpus.issues.length,
    issuesWithVoteSignal: corpus.issuesWithVoteSignal,
    upstream: stats,
  };
}

export async function computePartikartet(
  filters: PartikartetFilters,
  pairPartyA: string | null = null,
  pairPartyB: string | null = null,
): Promise<PartikartetPayload> {
  const base = await computePartikartetBaseEvaluation(filters);
  return partikartetPayloadFromBase(base, pairPartyA, pairPartyB);
}
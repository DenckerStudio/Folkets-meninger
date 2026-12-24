import {
  createEmptyPartyPairMatrix,
  findCrossBlocSurprises,
  getPartyPairStats,
  rankPartyNeighbours,
  serializePartyPairMatrix,
  toPartyPairCell,
} from '@/lib/partikartet/party-pair-agreement';
import { shouldNotCachePartikartetBase } from '@/lib/partikartet/cache-policy';
import {
  PARTIKARTET_METHODOLOGY_NB,
  type PartikartetFilters,
  periodLabelNb,
} from '@/lib/partikartet/filters';
import {
  accumulatePartyPairFromCompactVotes,
  type CompactPartyVotes,
  partyStanceFromCompactVotes,
  PARTIKARTET_PARTY_ORDER,
} from '@/lib/partikartet/compact-votes';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import type {
  PartikartetFilterOptions,
  PartikartetPairDetail,
  PartikartetPartyRankings,
  PartikartetPayload,
  PartikartetVoteExample,
} from '@/lib/partikartet/types';
import type { PartikartetVoteFetchStats } from '@/lib/partikartet/vote-fetch';

export type PartikartetVoteringRecord = {
  issueId: string;
  sakTitle: string;
  voteringId: string;
  voteringTema: string;
  votedAtIso: string | null;
  /** Per-party flertallsposisjon (`f`/`m`/`.`) — ikke rå representant-rader (cache-vennlig). */
  votes: CompactPartyVotes;
};

export type PartikartetBaseEvaluation = {
  filters: PartikartetFilters;
  filterOptions: PartikartetFilterOptions;
  records: PartikartetVoteringRecord[];
  issuesScanned: number;
  issuesWithVoteSignal: number;
  upstream: PartikartetVoteFetchStats;
};

const PARTY_IDS = PARTIKARTET_PARTY_ORDER;

function buildExample(
  record: PartikartetVoteringRecord,
  partyA: string,
  partyB: string,
  voteA: 'for' | 'mot',
  voteB: 'for' | 'mot',
): PartikartetVoteExample {
  return {
    issueId: record.issueId,
    sakTitle: record.sakTitle,
    voteringId: record.voteringId,
    voteringTema: record.voteringTema,
    votedAtIso: record.votedAtIso,
    partyA,
    partyB,
    voteA,
    voteB,
  };
}

export function buildPartikartetPairDetail(
  records: PartikartetVoteringRecord[],
  partyA: string,
  partyB: string,
  matrix?: ReturnType<typeof createEmptyPartyPairMatrix>,
): PartikartetPairDetail | null {
  if (!PARTY_IDS.includes(partyA) || !PARTY_IDS.includes(partyB) || partyA === partyB) {
    return null;
  }

  const agreedExamples: PartikartetVoteExample[] = [];
  const disagreedExamples: PartikartetVoteExample[] = [];

  for (const record of records) {
    const voteA = partyStanceFromCompactVotes(record.votes, partyA);
    const voteB = partyStanceFromCompactVotes(record.votes, partyB);
    if (voteA !== 'for' && voteA !== 'mot') continue;
    if (voteB !== 'for' && voteB !== 'mot') continue;

    const example = buildExample(record, partyA, partyB, voteA, voteB);
    if (voteA === voteB) agreedExamples.push(example);
    else disagreedExamples.push(example);
  }

  agreedExamples.sort((a, b) => (b.votedAtIso ?? '').localeCompare(a.votedAtIso ?? ''));
  disagreedExamples.sort((a, b) => (b.votedAtIso ?? '').localeCompare(a.votedAtIso ?? ''));

  const matrixForStats = matrix ?? createEmptyPartyPairMatrix();
  if (!matrix) {
    for (const record of records) {
      accumulatePartyPairFromCompactVotes(matrixForStats, record.votes, PARTY_IDS);
    }
  }
  const cell = toPartyPairCell(getPartyPairStats(matrixForStats, partyA, partyB));

  return {
    partyA,
    partyB,
    stats: cell,
    agreedExamples: agreedExamples.slice(0, 6),
    disagreedExamples: disagreedExamples.slice(0, 6),
  };
}

export function buildPartikartetMatrixFromRecords(
  records: PartikartetVoteringRecord[],
): { matrix: ReturnType<typeof createEmptyPartyPairMatrix>; comparableVoteringer: number } {
  const matrix = createEmptyPartyPairMatrix();
  let comparableVoteringer = 0;
  for (const record of records) {
    const counted = accumulatePartyPairFromCompactVotes(matrix, record.votes, PARTY_IDS);
    if (counted) comparableVoteringer += 1;
  }
  return { matrix, comparableVoteringer };
}

export function partikartetPayloadFromBase(
  base: PartikartetBaseEvaluation,
  pairPartyA: string | null = null,
  pairPartyB: string | null = null,
): PartikartetPayload {
  const { filters, filterOptions, records, issuesScanned } = base;
  const { matrix, comparableVoteringer } = buildPartikartetMatrixFromRecords(records);

  const rankingsByParty: Record<string, PartikartetPartyRankings> = {};
  for (const partyId of PARTY_IDS) {
    rankingsByParty[partyId] = rankPartyNeighbours(matrix, partyId, PARTY_IDS);
  }

  const crossBlocSurprises = findCrossBlocSurprises(matrix, PARTY_IDS);

  const empty = comparableVoteringer === 0;
  const emptyMessage = empty
    ? 'Vi fant ingen felles partivoteringer med valgte filtre. Prøv et bredere tidsrom eller fjern komité-/tema-filter.'
    : null;

  let pairDetail: PartikartetPairDetail | null = null;
  if (pairPartyA && pairPartyB) {
    pairDetail = buildPartikartetPairDetail(records, pairPartyA, pairPartyB, matrix);
  }

  return {
    ok: true,
    filters,
    filtersLabel: {
      period: periodLabelNb(filters.period),
      committee: filters.committee,
      topic: filters.topic,
      sessionId: filters.sessionId,
    },
    methodology: PARTIKARTET_METHODOLOGY_NB,
    partyIds: PARTY_IDS,
    matrix: serializePartyPairMatrix(matrix),
    rankingsByParty,
    crossBlocSurprises,
    filterOptions,
    issuesScanned,
    voteringsEvaluated: records.length,
    comparableVoteringer,
    empty,
    emptyMessage,
    pairDetail,
  };
}

export function isPartikartetBaseCacheable(base: PartikartetBaseEvaluation): boolean {
  return !shouldNotCachePartikartetBase({
    issuesScanned: base.issuesScanned,
    voteringsEvaluated: base.records.length,
    issuesWithVoteSignal: base.issuesWithVoteSignal,
    upstream: base.upstream,
  });
}
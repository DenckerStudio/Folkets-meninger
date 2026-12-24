import 'server-only';

import type { SakVotering } from '@/lib/alignment/types';
import {
  accumulatePartyPairFromRows,
  createEmptyPartyPairMatrix,
  findCrossBlocSurprises,
  getPartyPairStats,
  rankPartyNeighbours,
  serializePartyPairMatrix,
  toPartyPairCell,
  type CrossBlocSurprise,
  type PartyPairCell,
} from '@/lib/partikartet/party-pair-agreement';
import { loadPartikartetFilterOptions, loadPartikartetIssueCorpus } from '@/lib/partikartet/issue-corpus';
import {
  PARTIKARTET_METHODOLOGY_NB,
  type PartikartetFilters,
  periodLabelNb,
} from '@/lib/partikartet/filters';
import { partyStanceFromRows, type VoteringsresultatRow } from '@/lib/sammenlign/votering-results';
import {
  createSammenlignVoteringCache,
  getSakVoteringerCached,
  getVoteringsresultatRowsCached,
} from '@/lib/sammenlign/votering-cache';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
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

export type {
  PartikartetPairDetail,
  PartikartetPartyRankings,
  PartikartetPayload,
  PartikartetVoteExample,
} from '@/lib/partikartet/types';

type VoteringRecord = {
  issueId: string;
  sakTitle: string;
  voteringId: string;
  voteringTema: string;
  votedAtIso: string | null;
  rows: VoteringsresultatRow[];
};

const PARTY_IDS = Object.keys(PARTY_LABELS);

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
): Promise<VoteringRecord | null> {
  const voteringer = await getSakVoteringerCached(cache, issueId);
  const substantive = voteringer.filter((v) => !isProtocolVotering(v));
  const primary = pickPrimaryVotering(substantive.length > 0 ? substantive : voteringer);
  if (!primary || typeof primary.votering_id !== 'number') return null;

  const voteringId = String(primary.votering_id);
  const rows = await getVoteringsresultatRowsCached(cache, voteringId);
  if (rows.length === 0) return null;

  const ms = sakVoteringTimeMs(primary as SakVotering);
  return {
    issueId,
    sakTitle,
    voteringId,
    voteringTema: primary.votering_tema?.trim() || 'Votering',
    votedAtIso: ms ? new Date(ms).toISOString() : null,
    rows,
  };
}

function buildExample(
  record: VoteringRecord,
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

function buildPairDetail(
  records: VoteringRecord[],
  partyA: string,
  partyB: string,
): PartikartetPairDetail | null {
  if (!PARTY_IDS.includes(partyA) || !PARTY_IDS.includes(partyB) || partyA === partyB) {
    return null;
  }

  const agreedExamples: PartikartetVoteExample[] = [];
  const disagreedExamples: PartikartetVoteExample[] = [];

  for (const record of records) {
    const voteA = partyStanceFromRows(record.rows, partyA);
    const voteB = partyStanceFromRows(record.rows, partyB);
    if (voteA !== 'for' && voteA !== 'mot') continue;
    if (voteB !== 'for' && voteB !== 'mot') continue;

    const example = buildExample(record, partyA, partyB, voteA, voteB);
    if (voteA === voteB) agreedExamples.push(example);
    else disagreedExamples.push(example);
  }

  agreedExamples.sort((a, b) => (b.votedAtIso ?? '').localeCompare(a.votedAtIso ?? ''));
  disagreedExamples.sort((a, b) => (b.votedAtIso ?? '').localeCompare(a.votedAtIso ?? ''));

  const matrix = createEmptyPartyPairMatrix();
  for (const record of records) {
    accumulatePartyPairFromRows(matrix, record.rows, PARTY_IDS);
  }
  const cell = toPartyPairCell(getPartyPairStats(matrix, partyA, partyB));

  return {
    partyA,
    partyB,
    stats: cell,
    agreedExamples: agreedExamples.slice(0, 6),
    disagreedExamples: disagreedExamples.slice(0, 6),
  };
}

export async function computePartikartet(
  filters: PartikartetFilters,
  pairPartyA: string | null = null,
  pairPartyB: string | null = null,
): Promise<PartikartetPayload> {
  const cache = createSammenlignVoteringCache();
  const [issues, filterOptions] = await Promise.all([
    loadPartikartetIssueCorpus(filters),
    loadPartikartetFilterOptions(),
  ]);

  const records = await mapWithConcurrency(issues, 6, (issue) =>
    resolvePrimaryVotering(issue.issueId, issue.title, cache),
  );

  const matrix = createEmptyPartyPairMatrix();
  let comparableVoteringer = 0;

  for (const record of records) {
    const counted = accumulatePartyPairFromRows(matrix, record.rows, PARTY_IDS);
    if (counted) comparableVoteringer += 1;
  }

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
    pairDetail = buildPairDetail(records, pairPartyA, pairPartyB);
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
    issuesScanned: issues.length,
    voteringsEvaluated: records.length,
    comparableVoteringer,
    empty,
    emptyMessage,
    pairDetail,
  };
}
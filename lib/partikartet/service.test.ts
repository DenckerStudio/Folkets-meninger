import assert from 'node:assert/strict';
import {
  buildPartikartetMatrixFromRecords,
  buildPartikartetPairDetail,
  isPartikartetBaseCacheable,
  partikartetPayloadFromBase,
  type PartikartetVoteringRecord,
} from '@/lib/partikartet/compute-core';
import { canonicalPairKey, getPartyPairStats, toPartyPairCell } from '@/lib/partikartet/party-pair-agreement';
import { createPartikartetVoteFetchStats } from '@/lib/partikartet/vote-fetch';
import { defaultPartikartetFilters } from '@/lib/partikartet/filters';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';

const ALL_PARTY_IDS = Object.keys(PARTY_LABELS);

function rowsFor(stances: Record<string, 'for' | 'mot'>) {
  const full: Record<string, 'for' | 'mot'> = {};
  for (const id of ALL_PARTY_IDS) {
    full[id] = stances[id] ?? 'for';
  }
  return Object.entries(full).map(([partiId, vote]) => ({
    votering: vote === 'for' ? 2 : 3,
    representant: { parti: { id: partiId } },
  }));
}

function record(
  issueId: string,
  stances: Record<string, 'for' | 'mot'>,
): PartikartetVoteringRecord {
  return {
    issueId,
    sakTitle: `Sak ${issueId}`,
    voteringId: `${issueId}-v`,
    voteringTema: 'Innstillingen',
    votedAtIso: '2026-01-15T12:00:00.000Z',
    rows: rowsFor(stances),
  };
}

const records: PartikartetVoteringRecord[] = [
  record('1', { A: 'for', H: 'for', FrP: 'mot' }),
  record('2', { A: 'for', H: 'mot', FrP: 'mot' }),
  record('3', { A: 'mot', H: 'mot', FrP: 'for' }),
];

const { matrix } = buildPartikartetMatrixFromRecords(records);
const matrixCell = toPartyPairCell(getPartyPairStats(matrix, 'A', 'FrP'));

const panel = buildPartikartetPairDetail(records, 'A', 'FrP', matrix);
assert.ok(panel);
assert.equal(panel.stats.comparable, matrixCell.comparable);
assert.equal(panel.stats.agree, matrixCell.agree);
assert.equal(panel.stats.agreementPercent, matrixCell.agreementPercent);
assert.ok(matrixCell.comparable >= 3, 'matrix should count comparable voteringer');

const payloadMatrix = partikartetPayloadFromBase(
  {
    filters: defaultPartikartetFilters(),
    filterOptions: { sessions: [], committees: [], topics: [] },
    records,
    issuesScanned: records.length,
    issuesWithVoteSignal: records.length,
    upstream: createPartikartetVoteFetchStats(),
  },
  'A',
  'FrP',
);

const key = canonicalPairKey('A', 'FrP');
const cellFromPayload = payloadMatrix.matrix[key];
assert.ok(cellFromPayload);
assert.equal(cellFromPayload.comparable, panel.stats.comparable);
assert.equal(payloadMatrix.pairDetail?.stats.comparable, cellFromPayload.comparable);

const poisonedBase = {
  filters: defaultPartikartetFilters(),
  filterOptions: { sessions: [], committees: [], topics: [] },
  records: [] as PartikartetVoteringRecord[],
  issuesScanned: 48,
  issuesWithVoteSignal: 40,
  upstream: (() => {
    const s = createPartikartetVoteFetchStats();
    s.sakVoteringerAttempts = 48;
    s.sakVoteringerFailures = 48;
    return s;
  })(),
};

assert.equal(isPartikartetBaseCacheable(poisonedBase), false);

console.log('lib/partikartet/service.test.ts ok');
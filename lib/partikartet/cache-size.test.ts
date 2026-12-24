import assert from 'node:assert/strict';
import type { PartikartetBaseEvaluation } from '@/lib/partikartet/compute-core';
import {
  compactPartyVotesFromRows,
  PARTIKARTET_PARTY_ORDER,
} from '@/lib/partikartet/compact-votes';
import { defaultPartikartetFilters } from '@/lib/partikartet/filters';
import { createPartikartetVoteFetchStats } from '@/lib/partikartet/vote-fetch';
import type { VoteringsresultatRow } from '@/lib/sammenlign/votering-results';

const REPS_PER_PARTY = [20, 28, 18, 12, 14, 8, 3, 5, 9]; // ~169 totalt, 9 partier
/** Stør nok til å overstige Next.js 2 MB `unstable_cache`-grense med rå rader. */
const VOTERING_COUNT = 280;

function simulatedRowsForVotering(seed: number): VoteringsresultatRow[] {
  const rows: VoteringsresultatRow[] = [];
  PARTIKARTET_PARTY_ORDER.forEach((partyId, partyIndex) => {
    const count = REPS_PER_PARTY[partyIndex] ?? 10;
    const partyFor = (seed + partyIndex) % 3 !== 0;
    for (let r = 0; r < count; r += 1) {
      rows.push({
        votering: partyFor ? 2 : 3,
        representant: { id: `${partyId}-${r}`, parti: { id: partyId } },
      });
    }
  });
  return rows;
}

function buildLargeBaseEvaluation(): PartikartetBaseEvaluation {
  const records = [];
  for (let i = 0; i < VOTERING_COUNT; i += 1) {
    const rows = simulatedRowsForVotering(i);
    const issueId = String(900_000 + i);
    records.push({
      issueId,
      sakTitle:
        `Endringer i statsbudsjettet 2026 under Eksempeldepartementet (kapittel ${i} – ` +
        'lang tittel som speiler Stortinget-eksporter)',
      voteringId: `${issueId}-primary`,
      voteringTema: i % 2 === 0 ? 'Innstillingen' : 'Forslag fra SV',
      votedAtIso: `2026-0${(i % 9) + 1}-15T12:00:00.000Z`,
      votes: compactPartyVotesFromRows(rows),
    });
  }

  return {
    filters: defaultPartikartetFilters(),
    filterOptions: {
      sessions: ['2024-2025', '2025-2026'],
      committees: Array.from({ length: 12 }, (_, j) => `Komité ${j}`),
      topics: Array.from({ length: 20 }, (_, j) => `Tema ${j}`),
    },
    records,
    issuesScanned: VOTERING_COUNT + 15,
    issuesWithVoteSignal: VOTERING_COUNT,
    upstream: createPartikartetVoteFetchStats(),
  };
}

function legacyBloatedEvaluation(base: PartikartetBaseEvaluation) {
  return {
    ...base,
    records: base.records.map((rec, i) => ({
      issueId: rec.issueId,
      sakTitle: rec.sakTitle,
      voteringId: rec.voteringId,
      voteringTema: rec.voteringTema,
      votedAtIso: rec.votedAtIso,
      rows: simulatedRowsForVotering(i),
    })),
  };
}

const evaluated = buildLargeBaseEvaluation();
const compactBytes = Buffer.byteLength(JSON.stringify(evaluated), 'utf8');
const legacyBytes = Buffer.byteLength(JSON.stringify(legacyBloatedEvaluation(evaluated)), 'utf8');

assert.ok(compactBytes < 500_000, `compact base should be < 500KB (got ${compactBytes})`);
assert.ok(compactBytes < 200_000, `compact base should be < 200KB (got ${compactBytes})`);
assert.ok(
  legacyBytes > 2_000_000,
  `legacy rows payload should exceed 2MB unstable_cache limit (got ${legacyBytes})`,
);

console.log(
  `partikartet cache-size: compact=${compactBytes} bytes legacy=${legacyBytes} bytes ` +
    `(${VOTERING_COUNT} voteringer × ~169 reps)`,
);
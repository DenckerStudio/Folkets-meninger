import assert from 'node:assert/strict';
import type { SakVotering } from '@/lib/alignment/types';
import {
  aggregatePartyStemmekartRows,
  buildStemmekartTotals,
  classifyPartyVoteBucket,
  sortPartyStemmekartRows,
  stemmekartMajorityBarWidthSum,
} from '@/lib/sak/stemmekart';
import {
  buildStemmekartBundleFromParts,
  resolveStemmekartOutcome,
} from '@/lib/sak/stemmekart-build';

assert.equal(
  classifyPartyVoteBucket({ for: 5, mot: 0, ikke_tilstede: 1 }),
  'for',
);
assert.equal(
  classifyPartyVoteBucket({ for: 2, mot: 3, ikke_tilstede: 0 }),
  'delt',
);
assert.equal(
  classifyPartyVoteBucket({ for: 0, mot: 0, ikke_tilstede: 4 }),
  'ikke_tilstede',
);

const rows = aggregatePartyStemmekartRows([
  { votering: 2, representant: { parti: { id: 'A' } } },
  { votering: 2, representant: { parti: { id: 'A' } } },
  { votering: 3, representant: { parti: { id: 'H' } } },
  { votering: 2, representant: { parti: { id: 'H' } } },
  { votering: 1, representant: { parti: { id: 'SV' } } },
]);

const ap = rows.find((r) => r.partyId === 'A');
const h = rows.find((r) => r.partyId === 'H');
assert.ok(ap && ap.bucket === 'for' && ap.for === 2);
assert.ok(h && h.bucket === 'delt' && h.for === 1 && h.mot === 1);

const sorted = sortPartyStemmekartRows(rows, 'bucket');
assert.equal(sorted[0]?.bucket, 'for');

const mainVote: SakVotering = {
  votering_id: 10,
  antall_for: 85,
  antall_mot: 12,
  antall_ikke_tilstede: 3,
  vedtatt: true,
  personlig_votering: true,
  votering_tema: 'Innstillingen',
};

const mainTotals = buildStemmekartTotals(mainVote);
assert.ok(mainTotals);
assert.equal(mainTotals.representantTotal, 100);
assert.equal(mainTotals.forPercent, 85);
assert.equal(mainTotals.motPercent, 12);
assert.equal(mainTotals.ikkeTilstedePercent, 3);
assert.equal(stemmekartMajorityBarWidthSum(mainTotals), 100);

const sak200404Vote: SakVotering = {
  votering_id: 99,
  antall_for: 86,
  antall_mot: 15,
  antall_ikke_tilstede: 68,
  vedtatt: true,
  personlig_votering: true,
};
const sak200404Totals = buildStemmekartTotals(sak200404Vote);
assert.ok(sak200404Totals);
assert.equal(sak200404Totals.representantTotal, 169);
assert.equal(sak200404Totals.forPercent, 51);
assert.equal(sak200404Totals.motPercent, 9);
assert.equal(sak200404Totals.ikkeTilstedePercent, 40);
assert.ok(
  Math.abs(stemmekartMajorityBarWidthSum(sak200404Totals) - 100) <= 1,
  `bar widths should sum to ~100, got ${stemmekartMajorityBarWidthSum(sak200404Totals)}`,
);

const outcome = resolveStemmekartOutcome({
  votering: mainVote,
  totals: mainTotals,
  sakVedtak: { kortvedtak: null, vedtakstekst: null },
  treatmentStatus: 'closed',
});
assert.equal(outcome.kind, 'vedtatt');

const pending = resolveStemmekartOutcome({
  votering: null,
  totals: null,
  sakVedtak: { kortvedtak: null, vedtakstekst: null },
  treatmentStatus: 'pending',
});
assert.equal(pending.label, 'Under behandling i komité');

const bundle = buildStemmekartBundleFromParts({
  voteringer: [mainVote],
  rowsByVoteringId: {
    '10': [
      { votering: 2, representant: { parti: { id: 'A' } } },
      { votering: 3, representant: { parti: { id: 'FrP' } } },
    ],
  },
  sakVedtak: { kortvedtak: 'Forslaget vedtas.', vedtakstekst: null },
  treatmentStatus: 'closed',
});

assert.equal(bundle.primaryVoteringId, '10');
assert.ok(bundle.byVoteringId['10']?.totals?.for === 85);
assert.equal(bundle.options.length, 1);

const splitRows = aggregatePartyStemmekartRows([
  { votering: 2, representant: { parti: { id: 'V' } } },
  { votering: 3, representant: { parti: { id: 'V' } } },
]);
assert.equal(splitRows[0]?.bucket, 'delt');

const multi: SakVotering[] = [
  {
    votering_id: 1,
    votering_tema: 'Dokumentet vedlegges protokollen',
    vedtatt: true,
    antall_for: 90,
    antall_mot: 0,
  },
  {
    votering_id: 2,
    votering_tema: 'Hovedvotering',
    vedtatt: true,
    antall_for: 50,
    antall_mot: 40,
    personlig_votering: true,
  },
];

const multiBundle = buildStemmekartBundleFromParts({
  voteringer: multi,
  rowsByVoteringId: {},
  sakVedtak: { kortvedtak: null, vedtakstekst: null },
  treatmentStatus: 'closed',
});
assert.equal(multiBundle.primaryVoteringId, '2');

console.log('lib/sak/stemmekart.test.ts ok');
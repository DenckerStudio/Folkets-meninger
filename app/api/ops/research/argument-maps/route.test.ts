import assert from 'node:assert/strict';
import { parseUpsertResearchArgumentMapBody } from '@/lib/research/argument-maps/ops-schema';

function validPayload() {
  return {
    theme: 'helse',
    week_start: '2026-12-01',
    arguments_for: [{ argument: 'Mer penger', count: 2, delta: 1 }],
    arguments_against: [],
    source_counts: { horingssvar: 0, stortinget: 0, rss: 0, kommentarer: 0 },
  };
}

const valid = parseUpsertResearchArgumentMapBody(validPayload());
assert.equal(valid.ok, true);

const tooMany = parseUpsertResearchArgumentMapBody({
  ...validPayload(),
  arguments_against: Array.from({ length: 41 }, (_, i) => ({
    argument: `mot${i}`,
    count: 1,
    delta: 0,
  })),
});
assert.equal(tooMany.ok, false);

const badWeek = parseUpsertResearchArgumentMapBody({
  ...validPayload(),
  week_start: 'ikke-dato',
});
assert.equal(badWeek.ok, false);

const unknown = parseUpsertResearchArgumentMapBody({
  ...validPayload(),
  ukjent: 1,
});
assert.equal(unknown.ok, false);

console.log('app/api/ops/research/argument-maps/route.test.ts ok');
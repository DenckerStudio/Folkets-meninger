import assert from 'node:assert/strict';
import { parseUpsertResearchArgumentMapBody } from '@/lib/research/argument-maps/ops-schema';

function validPayload() {
  return {
    theme: 'klima',
    week_start: '2026-12-08',
    arguments_for: [{ argument: 'Ja til mer vind', count: 12, delta: 3 }],
    arguments_against: [{ argument: 'Nei til kraftverk', count: 4, delta: -1 }],
    suggested_issues: [{ issue_id: '12345', reason: 'Aktuell debatt' }],
    suggested_questions: [{ question: 'Hva med nett?', reason: 'Mangler i debatten' }],
    source_counts: { horingssvar: 1, stortinget: 2, rss: 3, kommentarer: 4 },
    model: 'local',
    run_id: 'run-1',
    issue_id: '999',
  };
}

const ok = parseUpsertResearchArgumentMapBody(validPayload());
assert.equal(ok.ok, true);
if (!ok.ok) throw new Error('expected valid');

const tooManyFor = parseUpsertResearchArgumentMapBody({
  ...validPayload(),
  arguments_for: Array.from({ length: 41 }, (_, i) => ({
    argument: `a${i}`,
    count: 0,
    delta: 0,
  })),
});
assert.equal(tooManyFor.ok, false);

const badDate = parseUpsertResearchArgumentMapBody({
  ...validPayload(),
  week_start: '2026-13-40',
});
assert.equal(badDate.ok, false);

const unknownKey = parseUpsertResearchArgumentMapBody({
  ...validPayload(),
  extra: true,
});
assert.equal(unknownKey.ok, false);

console.log('lib/research/argument-maps/ops-schema.test.ts ok');
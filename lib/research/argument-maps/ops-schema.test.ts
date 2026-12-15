import assert from 'node:assert/strict';
import { parseUpsertResearchArgumentMapBody } from '@/lib/research/argument-maps/ops-schema';

function validPayload() {
  return {
    theme: 'klima',
    week_start: '2026-12-08',
    arguments_for: [
      {
        argument: 'Ja til mer vind',
        count: 12,
        delta: 3,
        sources: [
          {
            title: 'Innlegg om vind',
            url: '/dashboard/folkets-meninger/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
            source_type: 'innlegg' as const,
          },
        ],
      },
    ],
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
assert.equal(ok.input.arguments_for[0]?.count, 12);

const innleggSync = parseUpsertResearchArgumentMapBody({
  ...validPayload(),
  arguments_for: [
    {
      argument: 'Synk',
      count: 1,
      innlegg_count: 5,
      delta: 0,
      sources: [{ title: 'x', url: 'https://example.com', source_type: 'ekstern' }],
    },
  ],
});
assert.equal(innleggSync.ok, true);
if (!innleggSync.ok) throw new Error('expected valid sync');
assert.equal(innleggSync.input.arguments_for[0]?.count, 5);

const badSourceUrl = parseUpsertResearchArgumentMapBody({
  ...validPayload(),
  arguments_for: [
    {
      argument: 'Ugyldig',
      count: 1,
      delta: 0,
      sources: [{ title: 'x', url: '//evil.com', source_type: 'ekstern' }],
    },
  ],
});
assert.equal(badSourceUrl.ok, false);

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
import assert from 'node:assert/strict';
import { parseUpsertDebateSummaryBody, toDebateSummaryRpcPayload } from '@/lib/research/debate-summaries/ops-schema';

const TOPIC = '00000000-0000-4000-8000-000000000101';

function validPayload() {
  return {
    research_topic_id: TOPIC,
    reddit_signal_id: null,
    period_start: '2026-12-08',
    period_end: '2026-12-14',
    standpoints: [
      {
        label: 'Mer støtte til kollektiv',
        approx_comment_count: 'ca. 40',
        arguments_for: [{ text: 'Billigere for folk flest', approx_comment_count: 'ca. 12' }],
        arguments_against: [{ text: 'Høy kostnad for staten' }],
      },
    ],
  };
}

const ok = parseUpsertDebateSummaryBody(validPayload());
assert.equal(ok.ok, true);

const topicAlias = parseUpsertDebateSummaryBody({
  ...validPayload(),
  research_topic_id: undefined,
  topic_id: TOPIC,
});
assert.equal(topicAlias.ok, true);
if (topicAlias.ok) {
  assert.equal(topicAlias.input.research_topic_id, TOPIC);
}
if (ok.ok) {
  const again = toDebateSummaryRpcPayload(ok.input);
  const second = parseUpsertDebateSummaryBody({
    ...validPayload(),
    run_id: 'run-1',
  });
  assert.equal(second.ok, true);
  if (second.ok) {
    assert.deepEqual(
      toDebateSummaryRpcPayload({ ...second.input, run_id: 'run-1' }).period_start,
      again.period_start,
    );
  }
}

const username = parseUpsertDebateSummaryBody({
  ...validPayload(),
  standpoints: [
    {
      ...validPayload().standpoints[0],
      label: 'Hei u/bob og dere',
    },
  ],
});
assert.equal(username.ok, false);
if (!username.ok) {
  assert.equal(username.status, 422);
  assert.match(username.rejections[0]?.reason ?? '', /brukernavn/i);
}

const quote = parseUpsertDebateSummaryBody({
  ...validPayload(),
  standpoints: [
    {
      ...validPayload().standpoints[0],
      arguments_for: [
        {
          text: '"Dette er et veldig langt ordrett sitat som går langt over grensen for tolv ord"',
        },
      ],
    },
  ],
});
assert.equal(quote.ok, false);
if (!quote.ok) {
  assert.equal(quote.status, 422);
}

const bothSources = parseUpsertDebateSummaryBody({
  research_topic_id: TOPIC,
  reddit_signal_id: TOPIC,
  period_start: '2026-12-08',
  period_end: '2026-12-14',
  standpoints: validPayload().standpoints,
});
assert.equal(bothSources.ok, false);

const withMetrics = parseUpsertDebateSummaryBody({
  ...validPayload(),
  analyzed_comment_count: 42,
  standpoints: [
    {
      ...validPayload().standpoints[0],
      share_pct: 55.5,
    },
  ],
});
assert.equal(withMetrics.ok, true);
if (withMetrics.ok) {
  const payload = toDebateSummaryRpcPayload(withMetrics.input);
  assert.equal(payload.analyzed_comment_count, 42);
  const stands = payload.standpoints as Array<{ share_pct?: number }>;
  assert.equal(stands[0]?.share_pct, 55.5);
}

const withWakeupFields = parseUpsertDebateSummaryBody({
  ...validPayload(),
  endringsonske: true,
  engasjement: 410,
  lovhenvisning: { tekst: 'Vegtrafikkloven § 3', usikker: false },
});
assert.equal(withWakeupFields.ok, true);
if (withWakeupFields.ok) {
  const payload = toDebateSummaryRpcPayload(withWakeupFields.input);
  assert.equal(payload.endringsonske, true);
  assert.equal(payload.engasjement, 410);
}

console.log('lib/research/debate-summaries/ops-schema.test.ts ok');
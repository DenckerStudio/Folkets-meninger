import assert from 'node:assert/strict';
import { toDebateSummaryRpcPayload } from '@/lib/research/debate-summaries/ops-schema';

const input = {
  research_topic_id: '00000000-0000-4000-8000-000000000101',
  reddit_signal_id: null,
  period_start: '2026-12-08',
  period_end: '2026-12-14',
  standpoints: [
    {
      label: 'Skatt på formue',
      approx_comment_count: 'ca. 40',
      arguments_for: [{ text: 'Mer rettferdig fordeling' }],
      arguments_against: [{ text: 'Kan svekke investeringer' }],
    },
  ],
  model: 'test',
  run_id: 'run-a',
};

const first = toDebateSummaryRpcPayload(input);
const second = toDebateSummaryRpcPayload({ ...input, run_id: 'run-b', model: 'test-2' });
assert.equal(first.research_topic_id, second.research_topic_id);
assert.equal(first.period_start, second.period_start);
assert.equal(first.period_end, second.period_end);
assert.deepEqual(first.standpoints, second.standpoints);

console.log('lib/research/debate-summaries/debate-summary-idempotent.test.ts ok');
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  parseSakPollDraftOpsBody,
  sakPollDraftOpsHttpStatus,
} from '@/lib/polls/ops/sak-poll-draft';

const TOPIC = '11111111-1111-4111-8111-111111111111';

const parsed = parseSakPollDraftOpsBody({
  topic_id: TOPIC,
  title: 'Skal formuesskatten økes?',
  neutral_summary:
    'Regjeringen foreslår endringer i formuesskatten. Dette utkastet oppsummerer bakgrunnen for en folkemening.',
});
assert.equal(parsed.ok, true);

const alias = parseSakPollDraftOpsBody({
  research_topic_id: TOPIC,
  question: 'Skal formuesskatten økes?',
  neutral_summary:
    'Regjeringen foreslår endringer i formuesskatten. Dette utkastet oppsummerer bakgrunnen for en folkemening.',
});
assert.equal(alias.ok, true);
if (alias.ok) {
  assert.equal(alias.input.title, 'Skal formuesskatten økes?');
}

assert.equal(parseSakPollDraftOpsBody({ title: 'x' }).ok, false);

assert.equal(sakPollDraftOpsHttpStatus({ ok: true, poll_id: 'p', issue_id: 'i', created: true, research_topic_id: TOPIC }), 201);
assert.equal(
  sakPollDraftOpsHttpStatus({
    ok: false,
    error_code: 'poll_exists',
    message: 'm',
    poll_id: 'p',
  }),
  409,
);

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/polls/sak-drafts/route.ts'),
  'utf-8',
);
assert.match(routeSrc, /verifyOpsSecret\(request\)/);
assert.match(routeSrc, /createOpsSakPollDraft/);

console.log('app/api/ops/polls/sak-drafts/route.test.ts ok');
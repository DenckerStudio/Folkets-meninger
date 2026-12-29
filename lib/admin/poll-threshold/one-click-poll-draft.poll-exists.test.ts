import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(import.meta.dirname, 'one-click-poll-draft.ts'), 'utf8');

const pollExistsMatch = src.match(
  /if \(ops\.error_code === 'poll_exists'\) \{[\s\S]*?\n      \}/,
);
assert.ok(pollExistsMatch, 'expected poll_exists branch in one-click-poll-draft.ts');

const pollExistsBlock = pollExistsMatch[0];
assert.match(pollExistsBlock, /ok:\s*false/);
assert.match(pollExistsBlock, /status:\s*409/);
assert.match(pollExistsBlock, /error:\s*ops\.message/);
assert.doesNotMatch(pollExistsBlock, /savePollAdminDraftReceipt/);
assert.doesNotMatch(pollExistsBlock, /linkCandidateToPoll/);

console.log('lib/admin/poll-threshold/one-click-poll-draft.poll-exists.test.ts: ok');
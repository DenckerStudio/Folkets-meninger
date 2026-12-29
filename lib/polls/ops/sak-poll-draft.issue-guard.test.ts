import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(import.meta.dirname, 'sak-poll-draft.ts'), 'utf8');

assert.doesNotMatch(src, /\.from\('stortinget_issues'\)\.upsert/);
assert.match(src, /\.from\('stortinget_issues'\)\.insert/);
assert.match(src, /buildResearchTopicPublicTitle/);

console.log('lib/polls/ops/sak-poll-draft.issue-guard.test.ts: ok');
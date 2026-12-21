import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isValgomatPartyVoteIssueId } from '@/lib/valgomat/issue-id';

const src = readFileSync(join(process.cwd(), 'lib/valgomat/party-votes.ts'), 'utf8');
assert.match(src, /batchFetchPrimaryPartyVotesForIssues/);
assert.match(src, /DEFAULT_BATCH_CONCURRENCY/);
assert.match(src, /mapWithConcurrency/);
assert.doesNotMatch(src, /Promise\.all\(issueIds\.map/);

assert.equal(isValgomatPartyVoteIssueId('200384'), true);

console.log('lib/valgomat/party-votes.test.ts ok');
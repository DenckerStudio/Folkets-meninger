import assert from 'node:assert/strict';
import {
  isValgomatPartyVoteIssueId,
  normalizeValgomatIssueId,
} from '@/lib/valgomat/issue-id';

assert.equal(normalizeValgomatIssueId(' 103102 '), '103102');
assert.equal(normalizeValgomatIssueId('research-topic:abc'), 'research-topic:abc');
assert.equal(normalizeValgomatIssueId(null), null);

assert.equal(isValgomatPartyVoteIssueId('103102'), true);
assert.equal(isValgomatPartyVoteIssueId('research-topic:abc'), false);
assert.equal(isValgomatPartyVoteIssueId(' '), false);

console.log('lib/valgomat/issue-id.test.ts ok');
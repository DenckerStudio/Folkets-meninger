import assert from 'node:assert/strict';
import { parseValgomatPastanderOpsListQuery } from '@/lib/valgomat/party-positions/pastander-ops-schema';

const defaults = parseValgomatPastanderOpsListQuery({});
assert.equal(defaults.ok, true);
if (defaults.ok) {
  assert.equal(defaults.input.limit, 200);
  assert.equal(defaults.input.offset, 0);
  assert.equal(defaults.input.stortinget_issue_id, undefined);
}

const withIssue = parseValgomatPastanderOpsListQuery({
  stortinget_issue_id: '103102',
  limit: '50',
  offset: '10',
});
assert.equal(withIssue.ok, true);
if (withIssue.ok) {
  assert.equal(withIssue.input.stortinget_issue_id, '103102');
  assert.equal(withIssue.input.limit, 50);
  assert.equal(withIssue.input.offset, 10);
}

const badLimit = parseValgomatPastanderOpsListQuery({ limit: '500' });
assert.equal(badLimit.ok, false);

console.log('lib/valgomat/party-positions/pastander-ops-schema.test.ts ok');
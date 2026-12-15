import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseValgomatPastanderOpsListQuery } from '@/lib/valgomat/party-positions/pastander-ops-schema';

const route = readFileSync(join(import.meta.dirname, 'route.ts'), 'utf8');

assert.match(route, /verifyOpsSecret/);
assert.match(route, /listValgomatPastanderForOps/);

const branch = parseValgomatPastanderOpsListQuery({ stortinget_issue_id: '103102' });
assert.equal(branch.ok, true);

const all = parseValgomatPastanderOpsListQuery({ offset: '0', limit: '200' });
assert.equal(all.ok, true);
if (all.ok) {
  assert.equal(all.input.stortinget_issue_id, undefined);
}

console.log('app/api/ops/valgomat/pastander/route.test.ts ok');
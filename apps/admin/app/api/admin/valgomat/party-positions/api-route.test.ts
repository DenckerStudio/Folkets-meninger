import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const listRoute = readFileSync(join(import.meta.dirname, 'route.ts'), 'utf8');
const actionRoute = readFileSync(
  join(import.meta.dirname, '[id]', '[action]', 'route.ts'),
  'utf8',
);

assert.match(listRoute, /requireAdmin\(\)/);
assert.match(listRoute, /listValgomatPartyPositionsForAdmin/);

assert.match(actionRoute, /requireAdmin\(\)/);
assert.match(actionRoute, /isValgomatPartyPositionAdminAction/);
assert.match(actionRoute, /applyValgomatPartyPositionAdminAction/);

console.log('apps/admin/app/api/admin/valgomat/party-positions/api-route.test.ts: ok');
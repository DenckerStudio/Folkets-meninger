import assert from 'node:assert/strict';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';

const prev = process.env['FM_FORMBRICKS_E2E'];
delete process.env['FM_FORMBRICKS_E2E'];
assert.equal(isFormbricksE2eMode(), false);
process.env['FM_FORMBRICKS_E2E'] = '1';
assert.equal(isFormbricksE2eMode(), true);
if (prev === undefined) delete process.env['FM_FORMBRICKS_E2E'];
else process.env['FM_FORMBRICKS_E2E'] = prev;

console.log('lib/admin/formbricks/e2e-mode.test.ts: ok');
import assert from 'node:assert/strict';
import { parsePartyPromiseListLimit } from '@/lib/party-promises/list-params';
import { verifyOpsSecret } from '@/lib/ops-auth';

const limit = parsePartyPromiseListLimit('100');
assert.equal(limit.ok, true);

process.env.CRON_SECRET = 'test-cron-secret-promises-get';
const missing = verifyOpsSecret(new Request('http://localhost/test'));
assert.equal(missing.ok, false);
if (!missing.ok) assert.equal(missing.status, 401);

const ok = verifyOpsSecret(
  new Request('http://localhost/test', { headers: { 'x-cron-secret': 'test-cron-secret-promises-get' } }),
);
assert.equal(ok.ok, true);

console.log('app/api/ops/promises/route.test.ts ok');
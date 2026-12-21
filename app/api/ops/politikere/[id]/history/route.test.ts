import assert from 'node:assert/strict';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';

const missing = verifyOpsSecret(new Request('http://localhost/test'));
assert.equal(missing.ok, false);

process.env.CRON_SECRET = 'test-cron-secret-integration';
const badHeader = verifyOpsSecret(
  new Request('http://localhost/test', { headers: { 'x-cron-secret': 'wrong' } }),
);
assert.equal(badHeader.ok, false);
if (!badHeader.ok) {
  const response = cronAuthResponse(badHeader);
  assert.equal(response.status, 401);
}

const good = verifyOpsSecret(
  new Request('http://localhost/test', { headers: { 'x-cron-secret': 'test-cron-secret-integration' } }),
);
assert.equal(good.ok, true);

console.log('app/api/ops/politikere/[id]/history/route.test.ts ok');
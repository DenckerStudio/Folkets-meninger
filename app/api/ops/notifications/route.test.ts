import assert from 'node:assert/strict';
import { POST } from '@/app/api/ops/notifications/route';

async function run() {
  const originalSecret = process.env.CRON_SECRET;

  delete process.env.CRON_SECRET;

  const unconfigured = await POST(
    new Request('http://localhost/api/ops/notifications', { method: 'POST', body: '{}' }),
  );
  assert.equal(unconfigured.status, 503);

  process.env.CRON_SECRET = 'test-cron-secret';

  const unauthorized = await POST(
    new Request('http://localhost/api/ops/notifications', { method: 'POST', body: '{}' }),
  );
  assert.equal(unauthorized.status, 401);

  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;

  console.log('app/api/ops/notifications/route.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
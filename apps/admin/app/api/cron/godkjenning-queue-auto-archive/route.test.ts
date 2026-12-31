import assert from 'node:assert/strict';
import { isFmAdminMiddlewarePublicPath } from '@/lib/admin/middleware-public-paths';
import { verifyCronAuth } from '@/lib/cron-auth-verify';

const CRON_PATH = '/api/cron/godkjenning-queue-auto-archive';
const originalSecret = process.env.CRON_SECRET;

function withSecret(secret: string | undefined, fn: () => void) {
  if (secret === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = secret;
  }
  try {
    fn();
  } finally {
    if (originalSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalSecret;
    }
  }
}

withSecret('cron-test-secret', () => {
  assert.equal(isFmAdminMiddlewarePublicPath(CRON_PATH), true);

  const noHeader = verifyCronAuth(new Request(`http://localhost${CRON_PATH}`));
  assert.deepEqual(noHeader, { ok: false, status: 401, error: 'Unauthorized' });

  const wrong = verifyCronAuth(
    new Request(`http://localhost${CRON_PATH}`, {
      headers: { 'x-cron-secret': 'wrong' },
    }),
  );
  assert.deepEqual(wrong, { ok: false, status: 401, error: 'Unauthorized' });

  const ok = verifyCronAuth(
    new Request(`http://localhost${CRON_PATH}`, {
      headers: { 'x-cron-secret': 'cron-test-secret' },
    }),
  );
  assert.deepEqual(ok, { ok: true });
});

console.log('apps/admin/app/api/cron/godkjenning-queue-auto-archive/route.test.ts: ok');
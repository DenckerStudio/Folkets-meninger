import assert from 'node:assert/strict';
import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { verifyOpsSecret } from '@/lib/ops-auth';

const originalSecret = process.env.CRON_SECRET;

function withSecret(secret: string | undefined, fn: () => void) {
  if (secret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = secret;
  try {
    fn();
  } finally {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  }
}

const routeSrc = readFileSync(join(import.meta.dirname, 'route.ts'), 'utf8');
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /handleSomeMotorOpsGeneratePost/);
assert.doesNotMatch(routeSrc, /postiz/i);

withSecret('route-test-cron-secret', () => {
  const missing = verifyOpsSecret(new Request('http://localhost', { method: 'POST' }));
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.status, 401);

  const wrong = verifyOpsSecret(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'x-cron-secret': 'not-the-secret' },
    }),
  );
  assert.equal(wrong.ok, false);
  if (!wrong.ok) assert.equal(wrong.status, 401);

  const ok = verifyOpsSecret(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'x-cron-secret': 'route-test-cron-secret' },
    }),
  );
  assert.equal(ok.ok, true);

  const expected = Buffer.from('route-test-cron-secret', 'utf8');
  const provided = Buffer.from('route-test-cron-secret', 'utf8');
  assert.equal(timingSafeEqual(expected, provided), true);
});

console.log('app/api/ops/publishing-studio/some-motor/generate/route.test.ts: ok');
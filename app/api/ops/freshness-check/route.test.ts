import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { POST } from './route';

const originalSecret = process.env.CRON_SECRET;

function withSecret(secret: string | undefined, fn: () => Promise<void>) {
  if (secret === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = secret;
  }
  return fn().finally(() => {
    if (originalSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalSecret;
    }
  });
}

const routeSrc = readFileSync(join(import.meta.dirname, 'route.ts'), 'utf8');
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /runFreshnessCheckBatch/);

async function run() {
  await withSecret('test-cron-secret', async () => {
    const noAuth = await POST(
      new Request('http://localhost/api/ops/freshness-check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          items: [
            {
              kind: 'issue',
              id: '123',
              last_activity_at: '2026-12-01T12:00:00+00:00',
            },
          ],
        }),
      }),
    );
    assert.equal(noAuth.status, 401);

    const invalidBody = await POST(
      new Request('http://localhost/api/ops/freshness-check', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-cron-secret': 'test-cron-secret',
        },
        body: JSON.stringify({ items: [] }),
      }),
    );
    assert.equal(invalidBody.status, 400);

    const ok = await POST(
      new Request('http://localhost/api/ops/freshness-check', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-cron-secret': 'test-cron-secret',
        },
        body: JSON.stringify({
          items: [
            {
              kind: 'topic',
              id: 't-1',
              last_activity_at: '2026-12-14T10:00:00+00:00',
            },
          ],
        }),
      }),
    );
    assert.equal(ok.status, 200);
    const json = (await ok.json()) as {
      results: Array<{ id: string; allowed: boolean; reason: string }>;
    };
    assert.equal(json.results.length, 1);
    assert.equal(json.results[0]?.id, 't-1');
    assert.equal(json.results[0]?.allowed, true);
    assert.equal(json.results[0]?.reason, 'fresh');
  });

  console.log('app/api/ops/freshness-check/route.test.ts ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
import assert from 'node:assert/strict';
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

const validBody = {
  items: [
    {
      id: 9001,
      sesjon_id: '2025-2026',
      sporsmal_type: 'skriftlig',
      title: 'Test',
      question_text: 'Spørsmålstekst',
    },
  ],
};

async function run() {
  await withSecret('test-cron-secret', async () => {
    const noAuth = await POST(
      new Request('http://localhost/api/ops/stortinget/sporsmal-sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(validBody),
      }),
    );
    assert.equal(noAuth.status, 401);

    const invalid = await POST(
      new Request('http://localhost/api/ops/stortinget/sporsmal-sync', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-cron-secret': 'test-cron-secret',
        },
        body: JSON.stringify({ items: [] }),
      }),
    );
    assert.equal(invalid.status, 400);

    const invalidType = await POST(
      new Request('http://localhost/api/ops/stortinget/sporsmal-sync', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-cron-secret': 'test-cron-secret',
        },
        body: JSON.stringify({
          items: [{ ...validBody.items[0], sporsmal_type: 'muntlig' }],
        }),
      }),
    );
    assert.equal(invalidType.status, 400);
  });

  console.log('app/api/ops/stortinget/sporsmal-sync/route.test.ts ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
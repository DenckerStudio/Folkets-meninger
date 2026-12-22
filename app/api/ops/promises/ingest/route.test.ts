import assert from 'node:assert/strict';

const originalSecret = process.env.CRON_SECRET;
const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function restoreEnv() {
  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;
  if (originalSupabaseUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
  if (originalServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceKey;
}

const promiseItem = {
  party_code: 'A',
  party_name: 'Arbeiderpartiet',
  program_title: 'APs program',
  source_url: 'https://example.com/ap.pdf',
  promise_text: 'Flere sykepleiere i kommunehelsetjenesten.',
};

async function run() {
  process.env.CRON_SECRET = 'test-cron-secret';

  const { POST } = await import('./route');

  const noAuth = await POST(
    new Request('http://localhost/api/ops/promises/ingest', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ promises: [promiseItem] }),
    }),
  );
  assert.equal(noAuth.status, 401);

  const invalid = await POST(
    new Request('http://localhost/api/ops/promises/ingest', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-cron-secret': 'test-cron-secret',
      },
      body: JSON.stringify({ promises: [] }),
    }),
  );
  assert.equal(invalid.status, 400);

  const upsertCalls: string[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const href =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method?.toUpperCase() ?? 'GET';
    if (href.includes('/rest/v1/party_promises') && (method === 'POST' || method === 'PATCH')) {
      upsertCalls.push(href);
      return new Response(null, { status: 201 });
    }
    return originalFetch(input as RequestInfo | URL, init);
  };

  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  try {
    const ok = await POST(
      new Request('http://localhost/api/ops/promises/ingest', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-cron-secret': 'test-cron-secret',
        },
        body: JSON.stringify({ promises: [promiseItem, promiseItem] }),
      }),
    );
    assert.equal(ok.status, 200);
    const json = (await ok.json()) as { inserted_or_updated?: number; total?: number };
    assert.equal(json.inserted_or_updated, 1);
    assert.equal(json.total, 2);
    assert.ok(upsertCalls.some((path) => path.includes('party_promises')));
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }

  console.log('app/api/ops/promises/ingest/route.test.ts ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
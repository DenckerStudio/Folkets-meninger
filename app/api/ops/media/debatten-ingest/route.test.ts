import assert from 'node:assert/strict';
import type { DebattenAppearance } from '@/lib/media/debatten-ingest/ops-schema';

const originalSecret = process.env.CRON_SECRET;
const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const originalAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function restoreEnv() {
  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;
  if (originalSupabaseUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
  if (originalServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceKey;
  if (originalAnonKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalAnonKey;
}

const appearance: DebattenAppearance = {
  politician_id: '12345',
  source: 'nrk_debatten',
  episode_prf_id: 'PRF999',
  episode_title: 'Debatten om helse',
  air_date: '2026-11-15',
  topic: 'Sykehus',
  summary_stance: 'Oppsummert standpunkt om mer kapasitet i spesialisthelsetjenesten.',
  source_url: 'https://tv.nrk.no/program/debatten/PRF999',
};

async function run() {
  process.env.CRON_SECRET = 'test-cron-secret';

  const { POST } = await import('./route');

  const noAuth = await POST(
    new Request('http://localhost/api/ops/media/debatten-ingest', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ appearances: [appearance] }),
    }),
  );
  assert.equal(noAuth.status, 401);

  const invalid = await POST(
    new Request('http://localhost/api/ops/media/debatten-ingest', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-cron-secret': 'test-cron-secret',
      },
      body: JSON.stringify({ appearances: [] }),
    }),
  );
  assert.equal(invalid.status, 400);

  const upsertCalls: string[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const href =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method?.toUpperCase() ?? 'GET';
    if (href.includes('/rest/v1/') && (method === 'POST' || method === 'PATCH')) {
      upsertCalls.push(href);
      return new Response(null, { status: 201 });
    }
    return originalFetch(input as RequestInfo | URL, init);
  };

  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  try {
    const ok = await POST(
      new Request('http://localhost/api/ops/media/debatten-ingest', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-cron-secret': 'test-cron-secret',
        },
        body: JSON.stringify({
          appearances: [
            appearance,
            { ...appearance, topic: 'Sykehus' },
            { ...appearance, topic: 'Pleie' },
          ],
          signal: {
            kind: 'nrk_debatten',
            external_id: 'prf999-sykehus',
            title: 'Debatten: sykehus',
            url: 'https://tv.nrk.no/program/debatten/PRF999',
            source: 'nrk_debatten',
            published_at: '2026-11-15T20:00:00+01:00',
          },
        }),
      }),
    );
    assert.equal(ok.status, 200);
    const json = (await ok.json()) as {
      ok: boolean;
      upserted: number;
      skipped: number;
      signal_upserted: boolean;
    };
    assert.equal(json.ok, true);
    assert.equal(json.upserted, 2);
    assert.equal(json.skipped, 1);
    assert.equal(json.signal_upserted, true);
    assert.ok(
      upsertCalls.some((path) => path.includes('politician_media_appearances')),
      'forventet upsert mot politician_media_appearances',
    );
    assert.ok(
      upsertCalls.some((path) => path.includes('topic_external_signals')),
      'forventet upsert mot topic_external_signals',
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }

  console.log('app/api/ops/media/debatten-ingest/route.test.ts ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
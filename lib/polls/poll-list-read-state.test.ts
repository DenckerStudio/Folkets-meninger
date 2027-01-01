import assert from 'node:assert/strict';
import { listOpenPolls } from '@/lib/polls/service';

async function run() {
  const priorKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const priorUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const priorFetch = globalThis.fetch;
  const priorError = console.error;
  try {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.deepEqual(await listOpenPolls(40), []);
    await assert.rejects(listOpenPolls(40, { strict: true }), /utilgjengelige/);

    // Supabase client uses this synthetic address and an intercepted GET only;
    // there is no live database, service credential, network or write.
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-read-state-test';
    let status = 400;
    let body: unknown = { message: 'synthetic server failure' };
    globalThis.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      assert.equal(url.origin, 'http://127.0.0.1:9');
      assert.equal(url.pathname, '/rest/v1/polls');
      assert.equal((init?.method ?? 'GET').toUpperCase(), 'GET');
      assert.equal(url.searchParams.get('track'), 'eq.stortinget');
      assert.equal(url.searchParams.get('status'), 'in.(open,closed)');
      assert.equal(url.searchParams.get('limit'), '40');
      return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    };
    console.error = () => {}; // expected synthetic failure
    assert.deepEqual(await listOpenPolls(40), []);
    await assert.rejects(listOpenPolls(40, { strict: true }), /Kunne ikke hente/);

    status = 200;
    body = { unexpected: true };
    await assert.rejects(listOpenPolls(40, { strict: true }), /Ugyldig avstemningsliste/);
    body = [];
    assert.deepEqual(await listOpenPolls(40, { strict: true }), []);
  } finally {
    globalThis.fetch = priorFetch;
    console.error = priorError;
    if (priorKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = priorKey;
    if (priorUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = priorUrl;
  }
}

run().then(
  () => console.log('poll-list-read-state.test.ts: ok'),
  error => { console.error(error); process.exitCode = 1; },
);

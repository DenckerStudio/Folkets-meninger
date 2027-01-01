import assert from 'node:assert/strict';
import test from 'node:test';
import { checkRateLimit } from './rate-limit';
import { checkRateLimitMemory as hit, MAX_LOCAL_BUCKETS } from './rate-limit-memory';

test('shared decisions, private degraded logging and bounded process-local windows', async t => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const warnings: unknown[][] = [];
  t.mock.method(console, 'warn', (...args: unknown[]) => warnings.push(args));
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://private.example.test';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'private-token';
  const key = 'private:192.0.2.1';
  let calls = 0;
  let reply = () => Response.json({ ok: true, remaining: 1, retryAfterSeconds: 0 });
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    calls++;
    assert.equal(init.redirect, 'manual');
    return reply();
  });
  const check = () => checkRateLimit(key, 2, 1501);
  assert.deepEqual(await check(), { ok: true, remaining: 1 });
  reply = () => Response.json({ ok: false, remaining: 0, retryAfterSeconds: 7 });
  assert.deepEqual(await check(), { ok: false, retryAfterSeconds: 7 });
  const { POST } = await import('../app/api/cap/challenge/route');
  const denied = await POST(new Request('https://example.test/api/cap/challenge', { method: 'POST' }));
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get('retry-after'), '7');
  assert.equal(warnings.length, 0);

  for (const response of [
    Response.json({ ok: true, remaining: -1 }), Response.json({ ok: true, remaining: 2, retryAfterSeconds: 0 }),
    Response.json(true), Response.json({ ok: false }), new Response('private'), new Response(null, { status: 403 }),
    Response.redirect('https://private.example.test/elsewhere'),
  ]) {
    reply = () => response;
    assert.equal((await check()).ok, false);
  }
  assert.equal(calls, 10);
  reply = () => new Response('private', { status: 503 });
  assert.deepEqual(await check(), { ok: true, remaining: 1 });
  reply = () => { throw new Error(key); };
  assert.deepEqual(await check(), { ok: true, remaining: 0 });
  for (let i = 0; i < 50; i++) assert.deepEqual(await check(), { ok: false, retryAfterSeconds: 2 });
  now += 1500;
  assert.deepEqual(await check(), { ok: false, retryAfterSeconds: 1 });
  now++;
  assert.deepEqual(await check(), { ok: true, remaining: 1 });
  assert.equal(warnings.length, 4);
  reply = () => Response.json({ ok: false, remaining: 0, retryAfterSeconds: 5 });
  assert.deepEqual(await check(), { ok: false, retryAfterSeconds: 5 });

  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) =>
    new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error(key)))));
  assert.deepEqual(await check(), { ok: true, remaining: 0 });
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.equal((await check()).ok, false);
  assert.equal(hit('', 1, 1).ok, false);
  assert.equal(hit('x', 0, 1).ok, false);
  assert.equal(hit('x', 1, NaN).ok, false);

  now += 60000;
  assert.deepEqual(hit('kept', 2, 90000), { ok: true, remaining: 1 });
  for (let i = 1; i < MAX_LOCAL_BUCKETS; i++) {
    assert.equal(hit(String(i), 1, i === 500 ? 1001 : 60000).ok, true);
  }
  for (let i = 0; i < 1000; i++) {
    assert.deepEqual(hit('churn-' + i, 1, 1000), { ok: false, retryAfterSeconds: 2 });
  }
  assert.equal((await check()).ok, false);
  assert.deepEqual(hit('kept', 2, 90000), { ok: true, remaining: 0 });
  now += 1001;
  assert.equal(hit('new', 1, 60000).ok, true);
  assert.equal(hit('extra', 1, 60000).ok, false);
  assert.equal(hit('kept', 2, 90000).ok, false);
  now += 60000;
  assert.equal(hit('9999', 1, 10000).ok, true);
  assert.equal(hit('9999', 1, 10000).ok, false);
  for (let i = 0; i < MAX_LOCAL_BUCKETS - 2; i++) assert.ok(hit('again-' + i, 1, 60000).ok);
  assert.equal(hit('overflow', 1, 60000).ok, false);
  assert.equal(hit('kept', 2, 90000).ok, false);
  assert.deepEqual(warnings.map(([, detail]) => (detail as { reason: string }).reason),
    ['invalid', 'rejected', 'server', 'network', 'timeout', 'unconfigured', 'unconfigured', 'capacity']);
  assert.doesNotMatch(JSON.stringify(warnings), /private|192\.0\.2\.1|https?:/);
});

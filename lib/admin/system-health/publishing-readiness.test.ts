import assert from 'node:assert/strict';
import Module from 'node:module';
import { isFmAdminMiddlewarePublicPath } from '@/lib/admin/middleware-public-paths';

function stub(path: string, exports: object) {
  const id = require.resolve(path);
  const mod = new Module(id);
  mod.exports = exports;
  mod.loaded = true;
  require.cache[id] = mod;
}

async function run() {
  let auth = 401;
  stub('server-only', {});
  stub('@/lib/admin/gate', { requireAdmin: async () => ({ ok: auth === 200, status: auth }) });
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://synthetic.example.test';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic';

  const calls: Array<[URL, RequestInit]> = [];
  const original = globalThis.fetch;
  let mode = 'empty';
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    calls.push([url, init]);
    if (url.pathname === '/rest/v1/') {
      const path = '/rpc/change_godkjenning_archive';
      const operation = { responses: { 200: { description: 'OK' } } };
      const spec = { paths: { [path]: { post: operation } } };
      if (mode === 'down-spec') return new Response(null, { status: 503 });
      if (mode === 'missing') return Response.json({ paths: { [path + '_other']: { post: operation } } });
      if (mode === 'wrong-method') return Response.json({ paths: { [path]: { get: operation } } });
      if (mode === 'invalid') return Response.json({ paths: { [path]: { post: [] } } });
      if (mode === 'malformed') return new Response('not json');
      if (mode === 'large') return Response.json(spec, { headers: { 'Content-Length': '99999999' } });
      if (mode === 'chunked') return new Response(' '.repeat(8 * 1024 * 1024) + JSON.stringify(spec));
      if (mode === 'slow-spec') return new Response(new ReadableStream({
        start(controller) {
          init.signal?.addEventListener('abort', () => controller.error(new Error()));
        },
      }));
      return Response.json(spec);
    }
    if (url.pathname.endsWith('queue_archive') && mode === 'schema') {
      return Response.json({ error: 'private' }, { status: 400 });
    }
    if (url.pathname.endsWith('some_drafts')) {
      if (mode === 'timeout') {
        return new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error())));
      }
      if (mode === 'down') throw new Error('private');
      if (mode === 'bad') return Response.json({ error: 'private' });
      if (mode === 'present') return Response.json([{ workflow_status: 'til_godkjenning' }]);
    }
    return Response.json([]);
  };

  try {
    const live = await import('../../../apps/admin/app/api/health/route');
    const route = await import('../../../apps/admin/app/api/admin/readiness/route');
    assert.equal(isFmAdminMiddlewarePublicPath('/api/admin/readiness'), false);
    assert.equal(live.dynamic, 'force-static');
    assert.deepEqual(await live.GET().json(), { ok: true });
    for (auth of [401, 403]) {
      const response = await route.GET();
      assert.equal(response.status, auth);
      assert.deepEqual(await response.json(), { ok: false });
    }
    assert.equal(calls.length, 0);
    auth = 200;
    for (mode of ['empty', 'present', 'bad', 'down', 'schema', 'missing', 'wrong-method', 'invalid', 'malformed', 'large', 'chunked', 'down-spec', 'slow-spec', 'timeout']) {
      calls.length = 0;
      const response = await route.GET();
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      if (mode === 'empty' || mode === 'present') {
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { status: 'ready', publishingCandidates: mode });
      } else {
        assert.equal(response.status, 503);
        assert.equal(response.headers.get('retry-after'), '30');
        assert.deepEqual(await response.json(), { status: 'degraded', publishingCandidates: 'unknown' });
      }
      assert.equal(calls.length, 4);
      for (const [url, init] of calls) {
        assert.equal(url.origin, 'https://synthetic.example.test');
        assert.equal(init.redirect, 'error');
        assert.equal(init.cache, 'no-store');
        assert.equal(init.body, undefined);
        assert.equal(init.method, 'GET');
        assert.ok(!url.pathname.includes('/rpc/'));
        if (url.pathname === '/rest/v1/') {
          assert.equal(new Headers(init.headers).get('accept'), 'application/openapi+json');
        } else {
          assert.equal(url.searchParams.get('limit'), url.pathname.endsWith('queue_archive') ? '0' : '1');
        }
      }
    }
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    calls.length = 0;
    assert.equal((await route.GET()).status, 503);
    assert.equal(calls.length, 0);
  } finally {
    globalThis.fetch = original;
  }
}

void run();

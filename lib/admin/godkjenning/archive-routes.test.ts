import assert from 'node:assert/strict';
import Module from 'node:module';

// Each test file runs in its own tsx process. Exercise real route handlers,
// queue selection and service with synthetic data at external boundaries.
function stub(path: string, exports: object) {
  const id = require.resolve(path);
  const mod = new Module(id);
  mod.exports = exports;
  mod.loaded = true;
  require.cache[id] = mod;
}

async function run() {
  const items = ['a', 'b'].map((id) => ({
    key: 'oversettelse:' + id + ':nn', contentType: 'oversettelse', status: 'ny',
    title: id, updatedAt: '2020-01-01T00:00:00Z', priority: 0,
  }));
  const writes: Array<{ p_id: string; p_restore: boolean }> = [];
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic';
  process.env.CRON_SECRET = 'synthetic';
  stub('server-only', {});
  stub('@/lib/admin/gate', { requireAdmin: async () => ({ ok: true }) });
  stub('@/lib/admin/blog-draft-edit', { isBlogDraftEditConfigured: () => false });
  stub('@/lib/cms/payload-client', { isCmsConfigured: () => false });
  stub('@/lib/admin/redaksjonspult/fetch-queue', { fetchEditorialQueueItems: async () => items });
  const list = async () => ({ drafts: [], tableMissing: false });
  stub('@/lib/admin/publishing-studio/service', {
    listSomeDraftsForAdmin: list, listNewsletterDraftsForAdmin: list,
  });
  const read = () => ({ data: [], error: null });
  stub('@/lib/supabase', { getServiceSupabase: () => ({
    from: () => ({ select: () => ({
      is: read, not: read, eq: () => ({ maybeSingle: () => ({ data: { value: 7 } }) }),
    }) }),
    rpc: (name: string, args: typeof writes[number]) => {
      assert.equal(name, 'change_godkjenning_archive');
      writes.push(args);
      return args.p_id === 'a:nn' ? { data: 'archive-id' } : { error: { code: 'PT409' } };
    },
  }) });
  const queue = await import('../../../apps/admin/app/api/admin/redaksjonspult/queue/route');
  const archive = await import('../../../apps/admin/app/api/admin/godkjenning/queue/archive/route');
  const cron = await import('../../../apps/admin/app/api/cron/godkjenning-queue-auto-archive/route');
  const url = 'http://localhost/';
  const pending = await queue.GET(new Request(url));
  assert.equal((await pending.json()).items.length, 2);
  assert.equal(writes.length, 0);
  assert.equal('GET' in cron, false);
  const result = await cron.POST(new Request(url, { method: 'POST', headers: { 'x-cron-secret': 'synthetic' } }));
  assert.equal(result.status, 500);
  const body = await result.json();
  assert.equal(body.ok, false);
  assert.equal(body.archivedCount, 1);
  assert.deepEqual(body.archivedKeys, [items[0].key]);
  assert.equal(body.failures[0].itemKey, items[1].key);
  const post = (action: string, itemKey: string) => archive.POST(new Request(url, {
    method: 'POST', body: JSON.stringify({ action, itemKey }),
  }));
  assert.equal((await post('archive', items[1].key)).status, 409);
  assert.deepEqual(await (await post('restore', items[0].key)).json(), { ok: true });
  assert.equal(writes.at(-1)?.p_restore, true);
}

void run();

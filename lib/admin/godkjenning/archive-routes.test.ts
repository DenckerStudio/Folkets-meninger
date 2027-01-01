import assert from 'node:assert/strict';
import { archiveVersion } from '@/lib/admin/redaksjonspult/types';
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
  const draft = {
    id: 'draft', createdAt: '2020-01-01T00:00:00.123450Z',
    updatedAt: '2020-01-01T00:00:00.123456Z', workflowStatus: 'til_godkjenning',
  };
  const publishing = {
    ...items[0], key: 'some-utkast:draft', contentType: 'some-utkast', status: 'til_vurdering',
    updatedAt: draft.createdAt, sourceUpdatedAt: draft.updatedAt,
  };
  assert.equal(Date.parse(draft.createdAt), Date.parse(draft.updatedAt));
  assert.equal(archiveVersion(publishing), draft.updatedAt);
  const writes: Array<{ p_id: string; p_restore: boolean; p_expected_at: string }> = [];
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic';
  process.env.CRON_SECRET = 'synthetic';
  stub('server-only', {});
  stub('@/lib/admin/gate', { requireAdmin: async () => ({ ok: true }) });
  stub('@/lib/admin/blog-draft-edit', { isBlogDraftEditConfigured: () => false });
  stub('@/lib/cms/payload-client', { isCmsConfigured: () => false });
  const queueOptions: Array<{ includeExpiredBlog?: boolean; approvalQueueOnly?: boolean }> = [];
  stub('@/lib/admin/redaksjonspult/fetch-queue', { fetchEditorialQueueItems: async (options: typeof queueOptions[number]) => { queueOptions.push(options); return items; } });
  const list = async () => ({ drafts: [draft], tableMissing: false });
  stub('@/lib/admin/publishing-studio/service', {
    listSomeDraftsForAdmin: list, listNewsletterDraftsForAdmin: list,
  });
  let failure = '';
  const read = (kind: string) => failure === kind
    ? { data: null, error: { code: 'synthetic' } }
    : { data: [], error: null };
  stub('@/lib/supabase', { getServiceSupabase: () => ({
    from: () => ({ select: () => ({
      is: () => ({ ...read('active'), order: () => ({ limit: () => read('list') }) }),
      not: () => read('restored'), eq: () => ({ maybeSingle: () => ({ data: { value: 7 } }) }),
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
  assert.equal(queueOptions.at(-1)?.approvalQueueOnly, true);
  assert.equal(queueOptions.at(-1)?.includeExpiredBlog, false);
  const archiveView = await queue.GET(new Request(url + '?view=archive'));
  assert.equal(archiveView.status, 200);
  assert.equal(queueOptions.at(-1)?.includeExpiredBlog, true);
  assert.equal(queueOptions.at(-1)?.approvalQueueOnly, false);
  for (const kind of ['active', 'list', 'config']) {
    failure = kind;
    if (kind === 'config') delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const response = await queue.GET(new Request(kind === 'list' ? url + '?view=archive' : url));
    assert.equal(response.status, 500);
    assert.match((await response.json()).error, /Kunne ikke laste/);
  }
  failure = '';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic';
  assert.equal(writes.length, 0);
  assert.equal('GET' in cron, false);
  const result = await cron.POST(new Request(url, { method: 'POST', headers: { 'x-cron-secret': 'synthetic' } }));
  assert.equal(result.status, 500);
  const body = await result.json();
  assert.equal(body.ok, false);
  assert.equal(body.archivedCount, 1);
  assert.deepEqual(body.archivedKeys, [items[0].key]);
  assert.equal(body.failures[0].itemKey, items[1].key);
  items.push(publishing);
  await cron.POST(new Request(url, { method: 'POST', headers: { 'x-cron-secret': 'synthetic' } }));
  assert.equal(writes.at(-1)?.p_expected_at, draft.updatedAt);
  const bulk = await archive.POST(new Request(url, {
    method: 'POST', body: JSON.stringify({
      action: 'bulk_weak', itemKeys: [items[0].key, publishing.key],
      versions: { [publishing.key]: archiveVersion(publishing) },
    }),
  }));
  assert.equal(bulk.status, 409);
  const partial = await bulk.json();
  assert.match(partial.error, /1 av 2 arkivert/);
  assert.deepEqual(partial.archivedKeys, [items[0].key]);
  assert.equal(writes.at(-1)?.p_expected_at, draft.updatedAt);
  const post = (action: string, itemKey: string) => archive.POST(new Request(url, {
    method: 'POST', body: JSON.stringify({ action, itemKey }),
  }));
  assert.equal((await post('archive', items[1].key)).status, 409);
  assert.deepEqual(await (await post('restore', items[0].key)).json(), { ok: true });
  assert.equal(writes.at(-1)?.p_restore, true);
}

void run();

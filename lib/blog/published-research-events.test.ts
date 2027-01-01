import assert from 'node:assert/strict';
import { listPublishedResearchEvents } from './published-research-events';

async function run() {
  const deps = { base: 'https://cms.example.test', editorKey: 'synthetic-editor' };
  const posts = [
    ...Array.from({ length: 99 }, (_, i) => ({ id: i+1, sourceEvent: null, _status: 'published' })),
    { id: 100, sourceEvent: 'research_topic:a', _status: 'published', privateField: 'must-not-return' },
    { id: 101, sourceEvent: 'research_topic:b', _status: 'published' },
    { id: 102, sourceEvent: 'research_topic:a', _status: 'published' },
    { id: 103, sourceEvent: 'ordinary', _status: 'published' },
  ];
  let calls = 0;
  const fake: typeof fetch = async (url, init) => {
    const params = new URL(String(url)).searchParams;
    const page = Number(params.get('page'));
    calls += 1;
    assert.equal(init?.redirect, 'error');
    assert.equal(new Headers(init?.headers).get('Authorization'), 'users API-Key synthetic-editor');
    assert.equal(params.get('where[_status][equals]'), 'published');
    assert.equal(params.get('draft'), 'false');
    assert.equal(params.get('select[sourceEvent]'), 'true');
    return Response.json({ docs: posts.slice((page - 1) * 100, page * 100),
      page, totalPages: 2, totalDocs: posts.length, hasNextPage: page === 1 });
  };
  assert.deepEqual(await listPublishedResearchEvents({ ...deps, fetcher: fake }), {
    ok: true, docs: [{ sourceEvent: 'research_topic:a', _status: 'published' },
      { sourceEvent: 'research_topic:b', _status: 'published' }],
  });
  assert.equal(calls, 2);
  assert.equal((await listPublishedResearchEvents({ ...deps, editorKey: null, fetcher: fake })).ok, false);
  for (const data of [
    { docs: [{ _status: 'published' }], page: 1, totalPages: 1, totalDocs: 1, hasNextPage: false },
    { docs: [{ _status: 'draft', sourceEvent: 'research_topic:a' }], page: 1, totalPages: 1, totalDocs: 1, hasNextPage: false },
    { docs: [], page: 1, totalPages: 11, totalDocs: 1001, hasNextPage: true },
    { docs: [], page: 1, totalPages: 1, totalDocs: 1, hasNextPage: false },
  ]) {
    const result = await listPublishedResearchEvents({ ...deps, fetcher: async () => Response.json(data) });
    assert.equal(result.ok, false);
  }
  assert.equal((await listPublishedResearchEvents({ ...deps, fetcher: async () => new Response('secret', {status:403}) })).ok, false);
  process.env.CRON_SECRET = 'synthetic-cron';
  const { POST } = await import('../../app/api/ops/blog/published-research-events/route');
  const unauth = await POST(new Request('https://app.example.test/api/ops/blog/published-research-events',{method:'POST'}));
  assert.equal(unauth.status, 401);
  const token = await POST(new Request('https://app.example.test/api/ops/blog/published-research-events',{method:'POST',headers:{'x-cron-secret':'bad'}}));
  assert.equal(token.status, 401);
  process.env.CMS_URL = 'https://cms.example.test';
  process.env.CMS_EDITOR_API_KEY = 'synthetic-editor';
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = fake;
    const good = await POST(new Request('https://app.example.test/api/ops/blog/published-research-events', { method:'POST', headers:{'x-cron-secret':'synthetic-cron'} }));
    assert.equal(good.status, 200);
    assert.match(good.headers.get('Cache-Control') ?? '', /no-store/);
    assert.deepEqual(await good.json(), { docs: [{ sourceEvent:'research_topic:a', _status:'published' }, { sourceEvent:'research_topic:b', _status:'published' }] });
  } finally { globalThis.fetch = originalFetch; }
  console.log('published-research-events.test.ts ok');
}
void run();

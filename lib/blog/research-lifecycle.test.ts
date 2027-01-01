import assert from 'node:assert/strict';
import { listResearchLifecycle, parseResearchRequestIds } from './research-lifecycle';

const deps = { base: 'https://cms.example.test', editorKey: 'synthetic-editor' };
const rows = {
  published: [
    { id: 1, _status: 'published', sourceEvent: 'research_topic:pub:variant', privateField: 'never-return' },
    { id: 2, _status: 'published', sourceEvent: 'research_topic:abc-longer' },
    ...Array.from({length: 100}, (_, i) => ({ id: 100+i, _status: 'published', sourceEvent: null })),
  ],
  active: [
    { id: 3, _status: 'draft', sourceEvent: 'research_topic:active', review: { state: 'ny' } },
    { id: 4, _status: 'draft', sourceEvent: 'research_topic:uncertain', review: { state: 'unexpected' } },
    { id: 5, _status: 'draft', sourceEvent: 'research_topic:rejected', review: { state: 'avvist' } },
    { id: 6, _status: 'draft', sourceEvent: 'research_topic:contradiction', expiredAt: '2026-12-15', review: {state:'ny'} },
  ],
  expired: [
    { id: 7, _status: 'draft', sourceEvent: 'research_topic:expired:2026', expiredAt: '2026-12-15', review: { state: 'ny' } },
    { id: 8, _status: 'draft', sourceEvent: 'research_topic:invalid-expiry', expiredAt: 'invalid', review: { state: 'ny' } },
    { id: 9, _status: 'draft', sourceEvent: 'research_topic:rejected', expiredAt: '2026-12-15', review: { state: 'ny' } },
  ],
};
let calls = 0;
const fake: typeof fetch = async (url, init) => {
  calls++;
  assert.equal(init?.method,'GET');
  assert.equal(init?.redirect,'error');
  assert.equal(init?.cache,'no-store');
  assert.equal(new Headers(init?.headers).get('Authorization'),'users API-Key synthetic-editor');
  const p = new URL(String(url)).searchParams;
  const published = p.get('where[_status][equals]') === 'published';
  assert.equal(p.get('draft'), published ? 'false' : 'true');
  const selected = published ? rows.published : p.get('where[expiredAt][exists]') === 'true' ? rows.expired : rows.active;
  const page = Number(p.get('page'));
  const totalPages = Math.ceil(selected.length/100);
  return Response.json({ page, totalDocs:selected.length, totalPages, hasNextPage:page<totalPages,
    docs:selected.slice((page-1)*100,page*100) });
};
async function run() {
  assert.deepEqual(parseResearchRequestIds(['a','b','a']), ['a','b']);
  for (const bad of [[], null, ['x:y'], ['%'], [''], [42], Array.from({length:101}, ()=>'a')]) {
    assert.equal(parseResearchRequestIds(bad), null);
  }
  const requestIds = ['pub','abc','active','expired','rejected','uncertain','contradiction','invalid-expiry','never'];
  const result = await listResearchLifecycle(requestIds, { ...deps, fetcher:fake });
  assert.equal(result.ok,true);
  if (!result.ok) throw new Error('expected read success');
  assert.equal(calls,4);
  assert.deepEqual(result.docs.map(x=>x.nextAction), [
    'already_published','verify_history','review_existing','recover_existing','do_not_regenerate',
    'verify_status','verify_status','verify_status','verify_history',
  ]);
  assert.equal(result.docs[4].counts.expired,1);
  assert.equal(result.docs[4].counts.rejected,1);
  assert.doesNotMatch(JSON.stringify(result), /privateField|never-return|synthetic-editor/);
  assert.equal((await listResearchLifecycle(['x'],{...deps,editorKey:null})).ok,false);
  assert.equal((await listResearchLifecycle(['x'],{...deps,fetcher:async()=>Response.json({ docs:[],page:1,totalDocs:1,totalPages:1,hasNextPage:false })})).ok,false);
  assert.equal((await listResearchLifecycle(['x'],{...deps,fetcher:async()=>new Response('sensitive',{status:403})})).ok,false);
  const duplicate: typeof fetch = async (url,init) => {
    const response = await fake(url,init);
    const body=await response.json();
    if (new URL(String(url)).searchParams.get('where[expiredAt][exists]') === 'true') body.docs[0].id=3;
    return Response.json(body);
  };
  assert.equal((await listResearchLifecycle(['expired'],{...deps,fetcher:duplicate})).ok,false);
  process.env.CRON_SECRET='synthetic-cron';
  process.env.CMS_URL=deps.base;
  process.env.CMS_EDITOR_API_KEY=deps.editorKey;
  const { POST } = await import('../../app/api/ops/blog/research-lifecycle/route');
  const original=globalThis.fetch;
  try {
    globalThis.fetch=fake;
    const make=(secret:string,body:string)=>new Request('https://app.example.test/api/ops/blog/research-lifecycle',{
      method:'POST',headers:{'x-cron-secret':secret},body,
    });
    const initialCalls=calls;
    assert.equal((await POST(make('wrong','{}'))).status,401);
    assert.equal((await POST(make('synthetic-cron','{'))).status,400);
    assert.equal((await POST(make('synthetic-cron','{"requestIds":["a:b"]}'))).status,400);
    assert.equal(calls,initialCalls);
    const good=await POST(make('synthetic-cron','{"requestIds":["expired","abc"]}'));
    assert.equal(good.status,200);
    assert.match(good.headers.get('Cache-Control')??'', /private, no-store/);
    assert.deepEqual((await good.json()).docs.map((x:{nextAction:string})=>x.nextAction),['recover_existing','verify_history']);
  } finally {globalThis.fetch=original;}
  console.log('research-lifecycle.test.ts ok');
}
void run();

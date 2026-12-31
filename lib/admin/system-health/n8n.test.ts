import assert from 'node:assert/strict';
import Module from 'node:module';
import { N8N_DRIFT_EXCLUDED_WORKFLOW_IDS } from '@/lib/admin/drift/n8n-folkets-workflow-allowlist';
import { n8nHealthMessage } from './format';
import { loadSystemHealthN8n } from './n8n';

const excluded = N8N_DRIFT_EXCLUDED_WORKFLOW_IDS[0];
const workflows = [
  { id: 'fm', name: 'Innhenting' },
  { id: 'unknown', name: 'Folkets Meninger', tags: [{ name: 'fm' }] },
  { id: 'private', parentFolder: { name: 'Personlig' } },
  { id: 'frid', tags: [{ name: 'FRID-IKS' }] },
  { id: 'archived', isArchived: true },
  { id: excluded },
];
const now = Date.now();
const at = (offset: number) => new Date(now + offset).toISOString();
const error = { workflowId: 'fm', id: 'verified', status: 'error', startedAt: at(-10000) };
const foreignTime = at(-4000);
const foreign = workflows.slice(1).map(({ id }) => ({
  ...error, workflowId: id, id: 'foreign-' + id, startedAt: foreignTime, stoppedAt: at(-3000),
}));
const page = (data: unknown[], nextCursor?: string) => Response.json({ data, nextCursor });

async function run() {
  Object.assign(process.env, {
    N8N_API_KEY: 'synthetic',
    N8N_API_URL: 'https://n8n.example.test',
    N8N_ADMIN_URL: 'https://n8n.example.test',
    N8N_DRIFT_VISIBLE_WORKFLOW_IDS: ['fm', 'private', 'frid', 'archived', excluded].join(','),
  });
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const requests: URL[] = [];
  const mixed: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    requests.push(url);
    assert.equal(init?.method, 'GET');
    assert.equal(init?.redirect, 'error');
    assert.equal(url.origin, 'https://n8n.example.test');
    const cursor = url.searchParams.get('cursor');
    if (url.pathname === '/api/v1/workflows') {
      assert.equal(url.searchParams.get('excludePinnedData'), 'true');
      return cursor === 'w' ? page(workflows) : page([{ id: 'other' }], 'w');
    }
    assert.equal(url.pathname, '/api/v1/executions');
    assert.equal(url.searchParams.get('includeData'), 'false');
    assert.ok(url.searchParams.get('startedAfter'));
    return cursor === 'e' ? page([
      { ...error, data: { private: 'hidden' } },
      { ...error, id: 'old', startedAt: at(-90000000) },
      { ...error, id: 'future', startedAt: at(90000000) },
      { ...error, id: 'latest', status: 'success', startedAt: at(-5000) },
    ]) : page([...foreign, error], 'e');
  };

  // Exercise the admin API and real aggregator with synthetic upstream responses.
  const gate = require.resolve('@/lib/admin/gate');
  const mod = new Module(gate);
  mod.exports = { requireAdmin: async () => ({ ok: true }) };
  mod.loaded = true;
  require.cache[gate] = mod;
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = mixed;
    const { GET } = await import('../../../apps/admin/app/api/admin/system-health/route');
    const response = await GET(new Request('http://localhost/api/admin/system-health'));
    assert.equal(response.status, 200);
    const snapshot = await response.json();
    assert.equal(requests.length, 4);
    assert.deepEqual(snapshot.n8n, {
      status: 'ready', adminUrl: 'https://n8n.example.test/',
      failedLast24Hours: 1, failedCountCapped: false,
      recentRuns: [
        { ...error, id: 'latest', status: 'success', startedAt: at(-5000), stoppedAt: null },
        { ...error, stoppedAt: null },
      ],
    });
  } finally {
    globalThis.fetch = originalFetch;
  }

  let calls = 0;
  const empty = await loadSystemHealthN8n(async () => {
    calls++;
    return page(workflows.slice(1));
  });
  assert.deepEqual(empty, { status: 'empty_scope' });
  assert.equal(calls, 1);
  assert.deepEqual(await loadSystemHealthN8n(async () => page(workflows, 'repeat')), {
    status: 'incomplete_scope',
  });

  function executions(getPage: () => Response) {
    return loadSystemHealthN8n(async input =>
      String(input).includes('/workflows?') ? page(workflows) : getPage());
  }
  for (const extra of [false, true]) {
    let pages = 0;
    const capped = await executions(() => {
      pages++;
      return page([{ ...error, id: pages }], pages < 20 || extra ? String(pages) : undefined);
    });
    assert.equal(pages, 20);
    assert.equal(capped.status, 'ready');
    assert.equal(capped.failedCountCapped, extra);
    assert.equal(capped.failedLast24Hours, 20);
    assert.equal(capped.recentRuns.length, 5);
    assert.equal(n8nHealthMessage(capped).includes('Ufullstendig'), extra);
  }
  const repeated = await executions(() => page(foreign, 'repeated'));
  assert.equal(repeated.status, 'ready');
  assert.equal(repeated.failedCountCapped, true);
  assert.deepEqual(repeated.recentRuns, []);
  const missingWorkflowId = await executions(() => page([
    { ...error, id: 'missing', workflowId: undefined, startedAt: foreignTime },
    { ...error, id: 'null-id', workflowId: null, startedAt: foreignTime },
    { ...error, id: 'invalid-id', workflowId: ' ', startedAt: foreignTime },
  ]));
  assert.deepEqual(missingWorkflowId, {
    status: 'ready', adminUrl: 'https://n8n.example.test/',
    failedLast24Hours: 0, failedCountCapped: true, recentRuns: [],
  });
  let redirectCalls = 0;
  const redirect = await loadSystemHealthN8n(async (_input, init) => {
    redirectCalls++;
    assert.equal(init?.redirect, 'error');
    return new Response(null, { status: 302, headers: { location: 'https://redirect.example.test' } });
  });
  assert.deepEqual(redirect, { status: 'unavailable' });
  assert.equal(redirectCalls, 1);
  const malformed = await executions(() => page([{ ...error, startedAt: 'invalid' }]));
  assert.equal(malformed.status, 'ready');
  assert.equal(malformed.failedCountCapped, true);
  let first = true;
  const failed = await executions(() => {
    if (!first) return new Response('private error', { status: 503 });
    first = false;
    return page([error], 'next');
  });
  assert.deepEqual(failed, { status: 'unavailable' });
  assert.deepEqual(await executions(() => Response.json({})), { status: 'unavailable' });
}

void run();

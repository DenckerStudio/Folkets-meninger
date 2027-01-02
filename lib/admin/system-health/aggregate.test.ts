import assert from 'node:assert/strict';
import { loadSystemHealthSnapshot } from '@/lib/admin/system-health/aggregate';
import { formatCountWithCap, formatSystemHealthUpdatedAt } from '@/lib/admin/system-health/format';
import { loadSystemHealthN8n } from '@/lib/admin/system-health/n8n';
import { loadSystemHealthGlitchTip } from '@/lib/admin/system-health/glitchtip';
import { loadSystemHealthLocalAi } from '@/lib/admin/system-health/local-ai';
import { loadSystemHealthRybbit } from '@/lib/admin/system-health/rybbit';
import { loadSystemHealthUptimeKuma } from '@/lib/admin/system-health/uptime-kuma';

function withEnv(overrides: Record<string, string | undefined>, fn: () => Promise<void>) {
  const touched = new Set<string>(Object.keys(overrides));
  const before = new Map<string, string | undefined>();
  for (const key of touched) {
    before.set(key, process.env[key]);
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return fn().finally(() => {
    for (const key of touched) {
      const prev = before.get(key);
      if (prev === undefined) delete process.env[key];
      else process.env[key] = prev;
    }
  });
}

async function run() {
  assert.ok(formatSystemHealthUpdatedAt('2026-01-15T10:30:00.000Z').includes('2026'));
  assert.equal(formatCountWithCap(12, false), '12');
  assert.equal(formatCountWithCap(12, true), '12+');

  await withEnv(
    {
      N8N_API_KEY: undefined,
      GLITCHTIP_API_TOKEN: undefined,
      GLITCHTIP_ORGANIZATION_SLUG: undefined,
      RYBBIT_API_KEY: undefined,
      NEXT_PUBLIC_RYBBIT_SITE_ID: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
    },
    async () => {
      const snapshot = await loadSystemHealthSnapshot();
      assert.equal(snapshot.n8n.status, 'not_configured');
      assert.equal(snapshot.glitchtip.status, 'not_configured');
      assert.equal(snapshot.rybbit.status, 'not_configured');
      assert.equal(snapshot.editorialDrafts.status, 'not_configured');
      assert.equal(snapshot.uptimeKuma.status, 'not_configured');
      assert.equal(snapshot.localAi.status, 'not_configured');
    },
  );

  const n8nFetch: typeof fetch = async (input) => {
    if (String(input).includes('/workflows?')) return Response.json({ data: [{ id: '42' }] });
    return Response.json({ data: [
      { id: '1', status: 'success', startedAt: new Date(Date.now() - 1000).toISOString(), workflowId: '42' },
      { id: '2', status: 'error', startedAt: new Date(Date.now() - 2000).toISOString(), workflowId: '42' },
    ] });
  };

  await withEnv(
    {
      N8N_DRIFT_VISIBLE_WORKFLOW_IDS: '42',
      N8N_API_KEY: 'test-key',
      N8N_API_URL: 'https://n8n.example.test',
    },
    async () => {
      const n8n = await loadSystemHealthN8n(n8nFetch);
      assert.equal(n8n.status, 'ready');
      if (n8n.status !== 'ready') return;
      assert.equal(n8n.failedLast24Hours, 1);
      assert.equal(n8n.recentRuns.length, 2);
      assert.equal(n8n.recentRuns[0]?.status, 'success');
    },
  );

  await withEnv(
    {
      N8N_API_KEY: 'test-key',
      N8N_API_URL: 'https://n8n.example.test',
    },
    async () => {
      const n8n = await loadSystemHealthN8n(async () => new Response('nope', { status: 503 }));
      assert.equal(n8n.status, 'unavailable');
    },
  );

  const glitchFetch: typeof fetch = async () =>
    new Response(JSON.stringify([{ id: '1' }, { id: '2' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  await withEnv(
    {
      GLITCHTIP_API_TOKEN: 'token',
      GLITCHTIP_ORGANIZATION_SLUG: 'folkets',
      GLITCHTIP_API_URL: 'https://glitch.example.test',
    },
    async () => {
      const glitch = await loadSystemHealthGlitchTip(glitchFetch);
      assert.equal(glitch.status, 'ready');
      if (glitch.status !== 'ready') return;
      assert.ok(glitch.unresolvedIssues >= 2);
    },
  );

  const rybbitFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ data: { sessions: 3, pageviews: 10, users: 2 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  await withEnv(
    {
      RYBBIT_API_KEY: 'rb-key',
      NEXT_PUBLIC_RYBBIT_SITE_ID: 'site-1',
      RYBBIT_API_URL: 'https://rybbit.example.test',
    },
    async () => {
      const rybbit = await loadSystemHealthRybbit(24, rybbitFetch);
      assert.equal(rybbit.status, 'ready');
      if (rybbit.status !== 'ready') return;
      assert.equal(rybbit.pageviews, 10);
      assert.equal(rybbit.sessions, 3);
      assert.match(rybbit.dateRange?.startDate ?? '', /^\d{4}-\d{2}-\d{2}$/);
      assert.match(rybbit.dateRange?.endDate ?? '', /^\d{4}-\d{2}-\d{2}$/);
      for (const data of [{}, {sessions:3,pageviews:10}, {sessions:-1,pageviews:10,users:2}]) {
        const missing=await loadSystemHealthRybbit(24,async()=>Response.json({data}));
        assert.equal(missing.status,'unavailable');
      }
      const zero=await loadSystemHealthRybbit(24,async()=>Response.json({data:{sessions:0,pageviews:0,users:0}}));
      assert.equal(zero.status,'ready');
    },
  );

  await withEnv(
    {
      RYBBIT_API_KEY: 'rb-key',
      NEXT_PUBLIC_RYBBIT_SITE_ID: 'site-1',
      RYBBIT_API_URL: 'https://rybbit.example.test',
    },
    async () => {
      const rybbit = await loadSystemHealthRybbit(24, async () => new Response('', { status: 500 }));
      assert.equal(rybbit.status, 'unavailable');
    },
  );

  const uptimeFetch: typeof fetch = async (input) => {
    const url = String(input);
    assert.match(url, /\/api\/status-page\/heartbeat\/folkets$/);
    return new Response(
      JSON.stringify({
        heartbeatList: {
          '1': [{ status: 1 }, { status: 1 }],
          '2': [{ status: 0 }],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  await withEnv(
    {
      UPTIME_KUMA_ADMIN_URL: 'https://uptime.example.test',
      UPTIME_KUMA_INTERNAL_URL: 'http://kuma.lan:3011',
      UPTIME_KUMA_STATUS_PAGE_SLUG: 'folkets',
    },
    async () => {
      const uptimeFetchInternal: typeof fetch = async (input) => {
        const url = String(input);
        assert.match(url, /^http:\/\/kuma\.lan:3011\/api\/status-page\/heartbeat\/folkets$/);
        return uptimeFetch(input);
      };
      const uptime = await loadSystemHealthUptimeKuma(uptimeFetchInternal);
      assert.equal(uptime.status, 'ready');
      if (uptime.status !== 'ready') return;
      assert.equal(uptime.statusPageLinked, true);
      assert.equal(uptime.monitorsTotal, 2);
      assert.equal(uptime.monitorsDown, 1);
    },
  );

  await withEnv(
    {
      UPTIME_KUMA_ADMIN_URL: 'https://uptime.example.test',
      UPTIME_KUMA_STATUS_PAGE_SLUG: undefined,
    },
    async () => {
      const uptime = await loadSystemHealthUptimeKuma(async () => new Response('nope', { status: 500 }));
      assert.equal(uptime.status, 'ready');
      if (uptime.status !== 'ready') return;
      assert.equal(uptime.statusPageLinked, false);
    },
  );

  const tagsFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ models: [{ name: 'gemma4:26b' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  await withEnv(
    {
      ANSWER_LLM_URL: 'http://ollama.example.test',
      ANSWER_LLM_MODEL: 'gemma4:26b',
    },
    async () => {
      const localAi = await loadSystemHealthLocalAi(tagsFetch);
      assert.equal(localAi.status, 'ready');
      if (localAi.status !== 'ready') return;
      assert.equal(localAi.modelAvailable, true);
      for (const payload of [{}, {models:[null]}, {models:[{name:4}]}]) {
        const invalid=await loadSystemHealthLocalAi(async()=>Response.json(payload));
        assert.equal(invalid.status,'unavailable');
      }
      const empty=await loadSystemHealthLocalAi(async()=>Response.json({models:[]}));
      assert.equal(empty.status,'ready');
      if(empty.status==='ready')assert.equal(empty.modelAvailable,false);
    },
  );

  console.log('lib/admin/system-health/aggregate.test.ts ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
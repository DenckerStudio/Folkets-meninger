import assert from 'node:assert/strict';
import Module from 'node:module';
import type { Module as NodeModule } from 'node:module';

type ModuleWithLoad = typeof Module & {
  _load: (request: string, parent: NodeModule, isMain: boolean) => unknown;
};

const moduleWithLoad = Module as ModuleWithLoad;
const originalLoad = moduleWithLoad._load;

moduleWithLoad._load = function patchedLoad(
  request: string,
  parent: NodeModule,
  isMain: boolean,
) {
  if (request === 'server-only') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const saved: Record<string, string | undefined> = {};
const envKeys = [
  'CHANGEDETECTION_INTERNAL_URL',
  'CHANGEDETECTION_ADMIN_URL',
  'CHANGEDETECTION_API_KEY',
  'CRAWL4AI_INTERNAL_URL',
  'CRAWL4AI_ADMIN_URL',
  'DOCLING_INTERNAL_URL',
  'DOCLING_ADMIN_URL',
  'DOCLING_SERVE_API_KEY',
  'SEARXNG_BASE_URL',
  'SEARXNG_ADMIN_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
] as const;

function saveEnv() {
  const mutable = process.env as Record<string, string | undefined>;
  for (const key of envKeys) {
    saved[key] = process.env[key];
    delete mutable[key];
  }
}

function restoreEnv() {
  const mutable = process.env as Record<string, string | undefined>;
  for (const key of envKeys) {
    if (saved[key] === undefined) delete mutable[key];
    else mutable[key] = saved[key];
  }
}

saveEnv();
const mutable = process.env as Record<string, string | undefined>;

mutable.CHANGEDETECTION_INTERNAL_URL = 'http://192.168.50.10:5000';
mutable.CRAWL4AI_INTERNAL_URL = 'http://10.0.0.8:11235';
mutable.DOCLING_INTERNAL_URL = 'http://127.0.0.1:8080';
mutable.SEARXNG_BASE_URL = 'http://192.168.50.154:8002';
mutable.CRAWL4AI_ADMIN_URL = 'https://crawl4ai-admin.example.test';
mutable.CHANGEDETECTION_API_KEY = 'test-key';

const changedetectionWatchesFixture = {
  'uuid-watch-1': {
    uuid: 'uuid-watch-1',
    title: 'Eksempel',
    url: 'https://example.test/feed',
    last_checked: 1_700_000_000,
    last_changed: 1_600_000_000,
  },
};

function requestHeader(init: RequestInit | undefined, name: string): string | undefined {
  const headers = init?.headers;
  if (!headers) return undefined;
  if (headers instanceof Headers) {
    return headers.get(name) ?? undefined;
  }
  if (Array.isArray(headers)) {
    const entry = headers.find(([key]) => key.toLowerCase() === name.toLowerCase());
    return entry?.[1];
  }
  const record = headers as Record<string, string>;
  return record[name] ?? record[name.toLowerCase()];
}

async function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input.toString();

  if (url.includes('/api/v1/watch')) {
    return new Response(JSON.stringify(changedetectionWatchesFixture), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  if (url.includes('searxng') || url.includes('/search?')) {
    return new Response(JSON.stringify({ results: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

async function run(): Promise<void> {
  const { loadDatakilderIndeksIngestionHealth } = await import(
    '@/lib/admin/datakilder-indeks/ingestion-health'
  );
  const payload = await loadDatakilderIndeksIngestionHealth(mockFetch);
  const serialized = JSON.stringify(payload);

  assert.ok(!serialized.includes('192.168.50'));
  assert.ok(!serialized.includes('10.0.0.8'));
  assert.ok(!serialized.includes('127.0.0.1'));
  assert.equal(payload.changedetectionWatches.length, 1);
  assert.equal(payload.changedetectionWatches[0]?.uuid, 'uuid-watch-1');

  for (const service of payload.services) {
    if (service.adminUrl) {
      const host = new URL(service.adminUrl).hostname;
      assert.ok(!host.startsWith('192.168.'));
      assert.ok(!host.startsWith('10.'));
      assert.notEqual(host, '127.0.0.1');
    }
  }

  const crawl4ai = payload.services.find((row) => row.id === 'crawl4ai');
  assert.equal(crawl4ai?.adminUrl, 'https://crawl4ai-admin.example.test/');

  delete mutable.CHANGEDETECTION_API_KEY;
  const missingKeyPayload = await loadDatakilderIndeksIngestionHealth(async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/api/v1/systeminfo')) {
      return new Response('{}', { status: 401 });
    }
    return mockFetch(input);
  });
  const cd = missingKeyPayload.services.find((row) => row.id === 'changedetection');
  assert.match(cd?.message ?? '', /API-nøkkel mangler/);
  assert.equal(cd?.status, 'degraded');

  delete mutable.DOCLING_SERVE_API_KEY;
  const doclingAuthPayload = await loadDatakilderIndeksIngestionHealth(async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/health')) {
      return new Response('{}', { status: 403 });
    }
    return mockFetch(input, init);
  });
  const doclingDenied = doclingAuthPayload.services.find((row) => row.id === 'docling');
  assert.equal(doclingDenied?.status, 'degraded');
  assert.match(doclingDenied?.message ?? '', /API-nøkkel mangler/);

  let doclingHealthApiKey: string | undefined;
  mutable.DOCLING_SERVE_API_KEY = 'docling-probe-key';
  await loadDatakilderIndeksIngestionHealth(async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/health')) {
      doclingHealthApiKey = requestHeader(init, 'X-Api-Key');
      return new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return mockFetch(input, init);
  });
  assert.equal(doclingHealthApiKey, 'docling-probe-key');
  delete mutable.DOCLING_SERVE_API_KEY;
}

run()
  .then(() => {
    restoreEnv();
    console.log('lib/admin/datakilder-indeks/ingestion-health.test.ts: ok');
  })
  .catch((err) => {
    restoreEnv();
    throw err;
  });
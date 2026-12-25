import assert from 'node:assert/strict';
import {
  DEFAULT_HINDSIGHT_BANK_ID,
  loadHindsightOverviewWithConfig,
  normalizeHindsightApiBaseUrl,
  parseHindsightHealthBody,
  parseHindsightRecallRows,
  recallHindsightMemoriesWithConfig,
  resolveHindsightAdminUrl,
  resolveHindsightBankId,
  retainHindsightMemoryWithConfig,
  validateHindsightRecallQuery,
  validateHindsightRetainInput,
  type HindsightFetchFn,
  type HindsightRuntimeConfig,
} from '@/lib/admin/hindsight/hindsight-admin-shared';

assert.equal(normalizeHindsightApiBaseUrl('  https://api.test/  '), 'https://api.test');
assert.equal(normalizeHindsightApiBaseUrl(''), null);
assert.equal(resolveHindsightBankId(undefined), DEFAULT_HINDSIGHT_BANK_ID);
assert.equal(resolveHindsightBankId(' custom '), 'custom');
assert.ok(resolveHindsightAdminUrl(undefined).includes('hindsight.heyklever.app'));

assert.equal(validateHindsightRecallQuery(''), 'Søketekst må fylles ut');
assert.equal(validateHindsightRecallQuery('  hei '), null);

assert.equal(validateHindsightRetainInput({ content: '' }), 'Innhold må fylles ut');
assert.equal(validateHindsightRetainInput({ content: 'OK' }), null);

const healthy = parseHindsightHealthBody({ status: 'healthy' });
assert.equal(healthy.ok, true);
assert.equal(healthy.status, 'healthy');

const sick = parseHindsightHealthBody({ status: 'degraded' });
assert.equal(sick.ok, false);

const recallRows = parseHindsightRecallRows({
  results: [{ id: 'm1', text: 'Tekst', document_id: 'doc-1' }],
});
assert.equal(recallRows.length, 1);
assert.equal(recallRows[0]?.documentId, 'doc-1');

async function run() {
const notConfigured = await loadHindsightOverviewWithConfig(null);
assert.equal(notConfigured.configured, false);
assert.equal(notConfigured.banks.length, 0);

const config: HindsightRuntimeConfig = {
  apiUrl: 'https://hindsight-api.test',
  apiKey: 'secret',
  bankId: 'folkets-meninger',
  adminUrl: 'https://hindsight-admin.test',
};

const recallMissing = await recallHindsightMemoriesWithConfig(null, 'test');
assert.equal(recallMissing.ok, false);
if (!recallMissing.ok) assert.equal(recallMissing.status, 503);

let capturedRecallPath = '';
const mockFetch: HindsightFetchFn = async (url, init) => {
  const method = init?.method ?? 'GET';
  const path = url.toString().replace(config.apiUrl, '');
  if (path === '/health' && method === 'GET') {
    return new Response(JSON.stringify({ status: 'healthy' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (path === '/v1/default/banks' && method === 'GET') {
    return new Response(JSON.stringify([{ id: 'folkets-meninger', name: 'FM' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (path.includes('/memories/recall') && method === 'POST') {
    capturedRecallPath = path;
    return new Response(
      JSON.stringify({ results: [{ id: 'r1', text: 'Svar', document_id: 'admin-note' }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }
  if (path.includes('/memories') && method === 'POST') {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return new Response('not found', { status: 404 });
};

const overview = await loadHindsightOverviewWithConfig(config, { fetchImpl: mockFetch });
assert.equal(overview.configured, true);
assert.equal(overview.health?.ok, true);
assert.equal(overview.banks.length, 1);

const recall = await recallHindsightMemoriesWithConfig(config, 'Hva vet vi?', undefined, {
  fetchImpl: mockFetch,
});
assert.equal(recall.ok, true);
if (recall.ok) assert.equal(recall.results.length, 1);
assert.ok(capturedRecallPath.includes('folkets-meninger'));

const retain = await retainHindsightMemoryWithConfig(
  config,
  { content: 'Ny regel', documentId: 'admin-manual' },
  { fetchImpl: mockFetch },
);
assert.equal(retain.ok, true);

const recallTimeout = await recallHindsightMemoriesWithConfig(config, 'test', undefined, {
  fetchImpl: async () => {
    const error = new Error('hindsight_timeout');
    throw error;
  },
});
assert.equal(recallTimeout.ok, false);
if (!recallTimeout.ok) assert.equal(recallTimeout.status, 504);

console.log('lib/admin/hindsight/hindsight-admin-shared.test.ts: ok');
}

void run().then(() => {
  // done
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
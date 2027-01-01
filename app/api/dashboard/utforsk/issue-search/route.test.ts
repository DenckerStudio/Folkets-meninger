import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPublicRankedSaker } from '@/lib/stortinget-saker-cache';
import { GET } from './route';

test('Utforsk only resolves bounded anonymous public rows in relevance order', async (t) => {
  const env = { ...process.env };
  t.after(() => { process.env = env; });
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://search.invalid';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'synthetic-anon';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-service';
  process.env.EMBED_QUERY_URL = 'https://embedding.invalid';

  const lookups: URL[] = [];
  const unexpected: string[] = [];
  let embeddingAvailable = true;
  const row = { title: 'Skole', status: 'pending', detail_json: 'private', ai_labels: ['skole'] };
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    switch (url.pathname) {
      case '/rest/v1/rpc/check_api_rate_limit':
        return Response.json({ ok: true, remaining: 0, retryAfterSeconds: 0 });
      case '/api/embed':
        return embeddingAvailable
          ? Response.json({ embedding: Array(1024).fill(0.1) })
          : new Response(null, { status: 503 });
      case '/rest/v1/rpc/search_issues_fts':
        return Response.json([]);
      case '/rest/v1/rpc/search_chunks_hybrid':
        return Response.json(['501', '501', '999', '777', '1'].map((issue_id, i) => ({
          issue_id, score_fused: 10 - i,
        })));
      case '/rest/v1/stortinget_issues':
        if (url.searchParams.has('limit') && !url.searchParams.has('id')) return Response.json([]);
        if (request.headers.get('apikey') !== 'synthetic-anon') unexpected.push('privileged read');
        lookups.push(url);
        return Response.json([
          { ...row, id: '1', status: 'closed' },
          { ...row, id: '777', status: 'draft' },
          { ...row, id: '501' },
          { ...row, id: '888' },
        ]);
      case '/rest/v1/rpc/get_stance_totals_batch':
        return Response.json({ code: 'PGRST202' }, { status: 404 });
      default:
        unexpected.push(url.pathname);
        return Response.json([]);
    }
  });
  const search = async (q: string) => (await GET(new Request(
    'https://example.invalid/api/dashboard/utforsk/issue-search?q=' + q,
  ))).json();

  assert.equal((await search('')).mode, 'none');
  const body = await search('skole');
  assert.deepEqual(body.issueIds, ['501', '1']);
  assert.deepEqual(body.issues[0].labels, ['Skole']);
  assert.equal(body.issues[1].status, 'closed');
  assert.doesNotMatch(JSON.stringify(body), /private|detail_json|777|999|888/);
  assert.equal(lookups[0].searchParams.get('status'), 'in.(pending,closed)');
  assert.doesNotMatch(lookups[0].searchParams.get('select')!, /detail_json|\*/);
  embeddingAvailable = false;
  assert.equal((await search('skole')).mode, 'lexical');
  assert.equal(lookups.length, 1);
  await getPublicRankedSaker(Array.from({ length: 501 }, (_, i) => String(i + 1)));
  assert.equal(lookups[1].searchParams.get('limit'), '120');
  assert.deepEqual(unexpected, []);
});

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

test('Innsikt only queries county results after closure, with either RPC version', async (t) => {
  const load = createRequire(import.meta.url);
  const env = { ...process.env };
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://polls.invalid';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'synthetic-anon';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  t.after(() => { process.env = env; });

  const openPolls = ['open', 'scheduled', 'missing', 'ended'].map((pollId) => ({
    pollId, title: pollId, issueId: null,
  }));
  function stub(name: string, exports: object) {
    const id = load.resolve(name);
    const before = load.cache[id];
    load.cache[id] = { id, loaded: true, exports } as NodeModule;
    t.after(() => { if (before) load.cache[id] = before; else delete load.cache[id]; });
  }
  stub('server-only', {});
  stub('@/lib/government-stats/snapshot', { buildGovernmentStatsSnapshot: () => ({}) });
  stub('@/lib/innsikt/umami-weekly-visitors', { loadUmamiWeeklyVisitors: () => null });
  stub('@/lib/innsikt/folk-vs-stortinget-rows', { loadInnsiktFolkVsStortingetRows: () => [] });
  stub('@/lib/innsikt/public-insight-summary', {
    fetchPublicInsightSummary: () => ({ folkMenerNow: { openPolls } }),
  });
  const { loadInnsiktPageData } = await import('./load-page-data');
  const countyCalls: string[] = [];
  const totalsCalls: string[] = [];
  let upgraded = false;
  const counts = { total: 5, ja: 3, nei: 1, blank: 1 };
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.pathname.endsWith('/polls')) {
      const id = url.searchParams.get('id')?.slice(3);
      return Response.json(id === 'missing' ? [] : [{
        id, track: 'stortinget', status: upgraded && id === 'ended' ? 'closed' : 'open',
        opens_at: id === 'scheduled' ? '2999-01-01T00:00:00Z' : null,
        closes_at: id === 'ended' ? '2000-01-01T00:00:00Z' : null,
      }]);
    }
    const { p_poll_id: id } = await request.json();
    if (url.pathname.endsWith('/get_poll_totals_by_fylke')) {
      countyCalls.push(id);
      return Response.json([{ ...counts, code: '03', name: 'Oslo', sufficientData: true }]);
    }
    totalsCalls.push(id);
    return Response.json(upgraded && id === 'open' ? { total: 5, ja: 0, nei: 0, blank: 0 } : counts);
  });

  for (upgraded of [false, true]) {
    countyCalls.length = totalsCalls.length = 0;
    const data = await loadInnsiktPageData();
    assert.deepEqual(totalsCalls, ['open', 'ended']);
    assert.deepEqual(data.folkMenerPolls.map((card) => card.totals), [
      { total: 5, ja: 0, nei: 0, blank: 0 }, counts,
    ]);
    assert.deepEqual(countyCalls, ['ended']);
    assert.equal(data.pollFylkeSections[0]?.byFylke[0]?.ja, 3);
  }
});

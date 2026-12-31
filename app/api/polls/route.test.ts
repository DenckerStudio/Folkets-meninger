import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { getPollById } from '@/lib/polls/service';

test('public poll responses for guests and signed-in readers', async (t) => {
  const env = { ...process.env };
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://polls.invalid';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'synthetic-anon';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-service';

  let user: { id: string } | null = null;
  let total = 0;
  const load = createRequire(import.meta.url);
  const server = load.resolve('@/lib/supabase-server');
  const original = load(server);
  const cached = load.cache[server]!;
  cached.exports = {
    getServerSupabase: async () => ({
      auth: { getUser: async () => ({ data: { user } }) },
      rpc(name: string, args: Record<string, unknown>) {
        const county = name === 'get_poll_totals_by_fylke';
        assert.deepEqual(Object.keys(args).sort(), county ? ['p_min_votes', 'p_poll_id'] : ['p_poll_id']);
        // Simulate the pre-migration response so app redaction is tested independently.
        const counts = { total, ja: total, nei: 0, blank: 0 };
        return { data: county ? [{ ...counts, code: '01', name: 'A', sufficientData: true }] : counts };
      },
    }),
  };
  t.after(() => {
    cached.exports = original;
    process.env = env;
  });
  const { GET } = await import('./route');
  const rows = [
    ['stortinget', 'open'], ['stortinget', 'closed'], ['stortinget', 'draft'],
    ['stortinget', 'archived'], ['stortinget', 'utløpt'], ['stortinget', 'expired'],
    ['system', 'open'], ['system', 'closed'], ['citizen', 'open'], ['stortinget', 'open'],
  ].map(([track, status], index) => ({
    id: String(index), track, status, title: 'Syntetisk avstemning',
    opens_at: index === 9 ? '2999-01-01T00:00:00Z' : null,
    generation_metadata: { model: 'internal-only' },
  }));

  const queries: URL[] = [];
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : input);
    queries.push(url);
    if (url.pathname === '/rest/v1/polls') {
      const id = url.searchParams.get('id')?.slice(3);
      // Deliberately ignore filters to exercise the DTO and visibility guard independently of RLS.
      return Response.json(id ? rows.filter((row) => row.id === id) : rows);
    }
    if (url.pathname.endsWith('/get_user_poll_vote')) {
      return Response.json(user?.id === 'reader' ? { hasVoted: true, vote: 'ja' } : { hasVoted: false });
    }
    return Response.json([]);
  });

  for (user of [null, { id: 'reader' }]) {
    for (const row of rows) {
      queries.length = 0;
      const response = await GET(new Request('https://example.invalid/api/polls?pollId=' + row.id));
      const body = await response.json();
      const params = queries[0].searchParams;
      assert.equal(params.get('track'), 'eq.stortinget');
      assert.equal(params.get('status'), 'in.(open,closed)');
      assert.doesNotMatch(params.get('select')!, /generation_metadata/);
      if (row.id === '0' || row.id === '1') {
        assert.equal(response.status, 200);
        assert.equal(body.poll.id, row.id);
        assert.equal(body.userVote, user ? 'ja' : null);
        assert.equal(body.hasVoted, Boolean(user));
        assert.doesNotMatch(JSON.stringify(body), /generationMetadata|internal-only/);
      } else {
        assert.equal(response.status, 404);
        assert.deepEqual(body, { error: 'Avstemning ikke funnet' });
        assert.equal(queries.length, 1);
      }
    }
    const list = await GET(new Request('https://example.invalid/api/polls'));
    const body = await list.json();
    assert.deepEqual(body.polls.map((poll: { id: string }) => poll.id), ['0', '1']);
    assert.doesNotMatch(JSON.stringify(body), /generationMetadata|internal-only/);
  }
  for (user of [null, { id: 'other' }, { id: 'reader' }]) {
    for (total = 0; total <= 6; total++) {
      for (const id of ['0', '1', '2']) {
        const response = await GET(new Request('https://example.invalid/api/polls?userId=reader&pollId=' + id));
        assert.equal(response.status, id === '2' ? 404 : 200);
        if (id === '2') continue;
        const data = await response.json();
        const hidden = id === '0' && user?.id !== 'reader';
        assert.equal(data.userVote, user?.id === 'reader' ? 'ja' : null);
        assert.equal(data.totals.total, total);
        assert.equal(data.totals.ja, hidden || total < 5 ? 0 : total);
        assert.equal(data.fylkeHiddenUntilVote, hidden);
        if (hidden) assert.deepEqual(data.byFylke, []);
        else assert.equal(data.byFylke[0].ja, total < 5 ? null : total);
      }
    }
  }
  const draft = await getPollById('2');
  assert.equal(draft?.generationMetadata?.model, 'internal-only');
});

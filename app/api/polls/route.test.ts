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
  const load = createRequire(import.meta.url);
  const server = load.resolve('@/lib/supabase-server');
  const original = load(server);
  const cached = load.cache[server]!;
  cached.exports = {
    getServerSupabase: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }),
  };
  t.after(() => {
    cached.exports = original;
    process.env = env;
  });
  const { GET } = await import('./route');
  const rows = [
    ['stortinget', 'open'], ['stortinget', 'closed'], ['stortinget', 'draft'],
    ['stortinget', 'archived'], ['stortinget', 'utløpt'], ['stortinget', 'expired'],
    ['system', 'open'], ['system', 'closed'], ['citizen', 'open'],
  ].map(([track, status], index) => ({
    id: String(index), track, status, title: 'Syntetisk avstemning',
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
      return Response.json({ hasVoted: true, vote: 'ja' });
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
  const draft = await getPollById('2');
  assert.equal(draft?.generationMetadata?.model, 'internal-only');
});

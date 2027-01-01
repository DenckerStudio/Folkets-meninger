import assert from 'node:assert/strict';
import { getCitizenOpinion, listCitizenOpinions, listCitizenOpinionsByIssue } from '@/lib/opinions/service';

async function run() {
  const priorKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const priorUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const priorFetch = globalThis.fetch;
  const priorError = console.error;
  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    assert.deepEqual(await listCitizenOpinions(40), []);
    await assert.rejects(listCitizenOpinions(40, { strict: true }), /utilgjengelige/);

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'synthetic-public-opinion-read-state';
    let listStatus = 200;
    let replyStatus = 200;
    let list: unknown = [];
    let replies: unknown = [];
    let replyCount: number | null = 0;
    let requireExact = true;
    let scoped = false;
    let detail = false;
    globalThis.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      assert.equal(url.origin, 'http://127.0.0.1:9');
      if (url.pathname === '/rest/v1/rpc/get_public_user_displays') {
        // Read-only display RPC for the synthetic reply, intercepted locally.
        assert.equal((init?.method ?? 'GET').toUpperCase(), 'POST');
        assert.deepEqual(JSON.parse(String(init?.body)), { p_user_ids: ['00000000-0000-4000-8000-000000000001'] });
        return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      assert.equal((init?.method ?? 'GET').toUpperCase(), 'GET');
      assert.equal(url.searchParams.get('is_removed'), url.pathname.includes('issues') ? null : 'eq.false');
      let status = 200;
      let data: unknown;
      const headers = new Headers({ 'Content-Type': 'application/json' });
      if (url.pathname === '/rest/v1/citizen_opinions') {
        if (detail) {
          assert.equal(url.searchParams.get('id'), 'eq.synthetic-opinion');
          status = listStatus;
          data = Array.isArray(list) ? list[0] ?? null : list;
        } else {
          assert.equal(url.searchParams.get('limit'), '40');
          assert.equal(url.searchParams.get('order'), 'created_at.desc');
          assert.equal(url.searchParams.get('stortinget_issue_id'), scoped ? 'eq.synthetic-sak' : null);
          status = listStatus;
          data = list;
        }
      } else if (url.pathname === '/rest/v1/citizen_opinion_replies') {
        assert.equal(new Headers(init?.headers).get('Prefer')?.includes('count=exact') ?? false, requireExact);
        status = replyStatus;
        data = replies;
        if (replyCount !== null && Array.isArray(replies)) {
          headers.set('Content-Range', replies.length === 0 ? `*/${replyCount}` : `0-${replies.length - 1}/${replyCount}`);
        }
      } else if (url.pathname === '/rest/v1/stortinget_issues') {
        data = [{ id: 'synthetic-sak', title: 'Syntetisk sak' }];
      } else {
        throw new Error('Unexpected synthetic request');
      }
      return new Response(JSON.stringify(data), { status, headers });
    };
    console.error = () => {};
    assert.deepEqual(await listCitizenOpinions(40, { strict: true }), []);
    listStatus = 400;
    list = { message: 'synthetic list failure' };
    assert.deepEqual(await listCitizenOpinions(40), []);
    await assert.rejects(listCitizenOpinions(40, { strict: true }), /Kunne ikke hente meninger/);
    listStatus = 200;
    list = { unexpected: 'payload' };
    await assert.rejects(listCitizenOpinions(40, { strict: true }), /Ugyldig meningsliste/);

    list = [{
      id: 'synthetic-opinion', title: 'Syntetisk innlegg', body: 'Kildesammendrag',
      stance: 'for', points: [], stortinget_issue_id: 'synthetic-sak',
      author_user_id: null, author_kind: 'system', source_label: 'Syntetisk kilde',
      created_at: '2026-01-01T00:00:00Z',
    }];
    scoped = true;
    const [zero] = await listCitizenOpinionsByIssue('synthetic-sak', 40, { strict: true });
    assert.ok(zero.systemGenerated);
    assert.deepEqual(zero.counts, { for: 1, blank: 0, imot: 0, total: 1 });
    assert.deepEqual(zero.replyCounts, { for: 0, blank: 0, imot: 0, total: 0 });
    replies = [{ opinion_id: 'synthetic-opinion', stance: 'imot' }];
    replyCount = 1;
    const [one] = await listCitizenOpinionsByIssue('synthetic-sak', 40, { strict: true });
    assert.deepEqual(one.counts, { for: 1, blank: 0, imot: 1, total: 2 });
    assert.deepEqual(one.replyCounts, { for: 0, blank: 0, imot: 1, total: 1 });
    requireExact = false;
    const [legacy] = await listCitizenOpinionsByIssue('synthetic-sak', 40);
    assert.deepEqual(legacy.counts, one.counts);
    assert.equal(legacy.replyCounts, undefined);
    requireExact = true;

    // Same filtered request, but PostgREST reports more rows than were returned.
    // No partial counts, no hidden truncation, no accidental count=0.
    replies = Array.from({ length: 1000 }, () => ({ opinion_id: 'synthetic-opinion', stance: 'imot' }));
    replyCount = 1001;
    replyStatus = 206;
    await assert.rejects(listCitizenOpinionsByIssue('synthetic-sak', 40, { strict: true }), /Ufullstendig svarliste/);
    requireExact = false;
    const [legacyPartial] = await listCitizenOpinionsByIssue('synthetic-sak', 40);
    assert.equal(legacyPartial.counts.total, 1001, 'legacy read remains unchanged');
    requireExact = true;
    replyStatus = 200;
    replies = [{ opinion_id: 'synthetic-opinion', stance: 'imot' }];
    for (const incompleteTotal of [null, 0, 2, -1, Number.NaN]) {
      replyCount = incompleteTotal;
      await assert.rejects(listCitizenOpinionsByIssue('synthetic-sak', 40, { strict: true }), /Ufullstendig svarliste/);
    }
    replyStatus = 400;
    replies = { message: 'synthetic reply failure' };
    await assert.rejects(listCitizenOpinionsByIssue('synthetic-sak', 40, { strict: true }), /Kunne ikke hente svar/);
    detail = true;
    await assert.rejects(getCitizenOpinion('synthetic-opinion', null, { strict: true }), /Kunne ikke hente svar/);
    replyStatus = 200;
    replies = [];
    for (const incompleteTotal of [null, 1, 1001, -1, Number.NaN]) {
      replyCount = incompleteTotal;
      await assert.rejects(getCitizenOpinion('synthetic-opinion', null, { strict: true }), /Ufullstendig svarliste/);
    }
    // A truncated detail response must fail before touching any author display:
    // these are deliberately identity-free synthetic rows.
    replies = Array.from({ length: 1000 }, () => ({ opinion_id: 'synthetic-opinion', stance: 'imot' }));
    replyCount = 1001;
    replyStatus = 206;
    await assert.rejects(getCitizenOpinion('synthetic-opinion', null, { strict: true }), /Ufullstendig svarliste/);
    replies = [];
    replyCount = 0;
    replyStatus = 200;
    const loadedDetail = await getCitizenOpinion('synthetic-opinion', null, { strict: true });
    assert.ok(loadedDetail);
    assert.deepEqual(loadedDetail.replies, []);
    assert.equal(loadedDetail.counts.total, 1);
    replies = [{
      id: 'synthetic-reply', opinion_id: 'synthetic-opinion', stance: 'imot',
      body: 'Syntetisk svar', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      author_user_id: '00000000-0000-4000-8000-000000000001',
    }];
    replyCount = 1;
    const completeDetail = await getCitizenOpinion('synthetic-opinion', null, { strict: true });
    assert.equal(completeDetail?.replies.length, 1);
    assert.deepEqual(completeDetail?.counts, { for: 1, blank: 0, imot: 1, total: 2 });
    requireExact = false;
    replyCount = null;
    const legacyDetail = await getCitizenOpinion('synthetic-opinion', null);
    assert.equal(legacyDetail?.replies.length, 1);
    assert.deepEqual(legacyDetail?.counts, completeDetail?.counts);
    requireExact = true;
    listStatus = 400;
    list = { message: 'synthetic detail failure' };
    await assert.rejects(getCitizenOpinion('synthetic-opinion', null, { strict: true }), /Kunne ikke hente meningen/);
  } finally {
    globalThis.fetch = priorFetch;
    console.error = priorError;
    if (priorKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = priorKey;
    if (priorUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = priorUrl;
  }
}
run().then(
  () => console.log('opinion-list-read-state.test.ts: ok'),
  error => { console.error(error); process.exitCode = 1; },
);

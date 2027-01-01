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
    let scoped = false;
    let detail = false;
    globalThis.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      assert.equal(url.origin, 'http://127.0.0.1:9');
      assert.equal((init?.method ?? 'GET').toUpperCase(), 'GET');
      assert.equal(url.searchParams.get('is_removed'), url.pathname.includes('issues') ? null : 'eq.false');
      let status = 200;
      let data: unknown;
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
        status = replyStatus;
        data = replies;
      } else if (url.pathname === '/rest/v1/stortinget_issues') {
        data = [{ id: 'synthetic-sak', title: 'Syntetisk sak' }];
      } else {
        throw new Error('Unexpected synthetic request');
      }
      return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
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
    const [one] = await listCitizenOpinionsByIssue('synthetic-sak', 40, { strict: true });
    assert.deepEqual(one.counts, { for: 1, blank: 0, imot: 1, total: 2 });
    assert.deepEqual(one.replyCounts, { for: 0, blank: 0, imot: 1, total: 1 });
    const [legacy] = await listCitizenOpinionsByIssue('synthetic-sak', 40);
    assert.deepEqual(legacy.counts, one.counts);
    assert.equal(legacy.replyCounts, undefined);
    replyStatus = 400;
    replies = { message: 'synthetic reply failure' };
    await assert.rejects(listCitizenOpinionsByIssue('synthetic-sak', 40, { strict: true }), /Kunne ikke hente svar/);
    detail = true;
    await assert.rejects(getCitizenOpinion('synthetic-opinion', null, { strict: true }), /Kunne ikke hente svar/);
    replyStatus = 200;
    replies = [];
    const loadedDetail = await getCitizenOpinion('synthetic-opinion', null, { strict: true });
    assert.ok(loadedDetail);
    assert.deepEqual(loadedDetail.replies, []);
    assert.equal(loadedDetail.counts.total, 1);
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

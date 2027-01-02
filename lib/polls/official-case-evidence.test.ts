import assert from 'node:assert/strict';
import { fetchOfficialCaseEvidence } from './official-case-evidence';
import { draftEvidenceSha256 } from './draft-evidence-contract';

const id = '123456';
const expected = `https://data.stortinget.no/eksport/sak?sakid=${id}&format=json`;
const clock = () => new Date('2027-01-02T12:00:00.000Z');
const raw = {
  id: 123456, tittel: 'Syntetisk forslag om en fiktiv eksempelordning',
  korttittel: 'Syntetisk eksempelordning', henvisning: 'Dokument 8:123 S (2026-2027)',
  status: 3, ferdigbehandlet: false,
  respons_dato_tid: '2027-01-02T13:00:00+01:00',
  sist_oppdatert_dato: '2026-12-30T00:00:00',
  vedtakstekst: 'Syntetisk oppdiktet tekst om et vedtak', innstillingstekst: 'Ikke en scope-kilde',
  publikasjon_referanse_liste: [
    { eksport_id: 'dok8-202627-123', lenke_tekst: 'Syntetisk Dokument 8', type: 2, lenke_url: 'https://example.org/untrusted' },
    { eksport_id: null, lenke_tekst: 'Syntetisk referanse uten eksport-ID', type: 'referat' },
  ],
};
function response(body: BodyInit, opts: ResponseInit = {}, url = expected) {
  const res = new Response(body, { ...opts, headers: { 'content-type': 'application/json; charset=utf-8', ...opts.headers } });
  Object.defineProperty(res, 'url', { value: url });
  return res;
}

async function run() {
  let calls = 0;
  const good = await fetchOfficialCaseEvidence(id, {
    now: clock, fetch: async (req, init) => {
      calls++;
      assert.equal(req, expected);
      assert.equal(init?.method, 'GET');
      assert.equal(init?.redirect, 'error');
      assert.equal(init?.cache, 'no-store');
      assert.ok(init?.signal);
      assert.deepEqual(init?.headers, { Accept: 'application/json' });
      return response(JSON.stringify(raw));
    },
  });
  assert.ok(good.ok);
  assert.equal(calls, 1);
  assert.equal(good.source.sourceIdentity, id);
  assert.equal(good.source.status, 'case');
  assert.equal(good.source.publishedAt, null);
  assert.equal(good.source.retrievedAt, clock().toISOString());
  assert.equal(good.source.validUntil, '2027-01-03T12:00:00.000Z');
  assert.equal(good.source.sha256, draftEvidenceSha256(good.source.canonicalText));
  assert.equal(good.rawStatus, 3);
  assert.equal(good.finalTreatment, false);
  assert.match(good.source.canonicalText, /Syntetisk forslag om en fiktiv eksempelordning/);
  assert.doesNotMatch(good.source.canonicalText, /vedtak|scope-kilde|2026-12-30|example\.org/iu);
  assert.deepEqual(good.publicationReferences, [
    { exportId: 'dok8-202627-123', title: 'Syntetisk Dokument 8', type: 2 },
    { exportId: null, title: 'Syntetisk referanse uten eksport-ID', type: 'referat' },
  ]);
  const check = async (body: unknown, code: string) => assert.deepEqual(
    await fetchOfficialCaseEvidence(id, { now: clock, fetch: async () => response(JSON.stringify(body)) }), { ok: false, code },
  );
  for (const input of ['abc','0','0123','123/../../other','123&format=xml','1234567890123','https://example.org']) {
    assert.deepEqual(await fetchOfficialCaseEvidence(input, {
      now: clock, fetch: async () => { throw new Error('must not request invalid ID'); },
    }), { ok: false, code: 'INVALID_CASE_ID' });
  }
  await check({ ...raw, id: 654321 }, 'CASE_MISMATCH');
  await check({ ...raw, id: '123456' }, 'CASE_MISMATCH');
  await check({ ...raw, tittel: ' ' }, 'INVALID_CASE_METADATA');
  await check({ ...raw, tittel: 'Syntetisk\nkontrolltegn i tittel' }, 'INVALID_CASE_METADATA');
  await check({ ...raw, status: 6 }, 'INVALID_CASE_METADATA');
  await check({ ...raw, ferdigbehandlet: 'false' }, 'INVALID_CASE_METADATA');
  await check({ ...raw, publikasjon_referanse_liste: null }, 'INVALID_CASE_METADATA');
  await check({ ...raw, publikasjon_referanse_liste: [{ ...raw.publikasjon_referanse_liste[0], eksport_id: '../evil' }] }, 'INVALID_CASE_METADATA');
  await check({ ...raw, publikasjon_referanse_liste: [raw.publikasjon_referanse_liste[0], raw.publikasjon_referanse_liste[0]] }, 'INVALID_CASE_METADATA');
  assert.deepEqual(await fetchOfficialCaseEvidence(id, { fetch: async () => { throw Error('temporary blocked'); }, now: clock }), { ok: false, code: 'SOURCE_UNAVAILABLE' });
  for (const res of [
    response(JSON.stringify(raw), { status: 302 }),
    response(JSON.stringify(raw), { status: 404 }),
    response(JSON.stringify(raw), { headers: { 'content-type': 'text/html' } }),
    response(JSON.stringify(raw), {}, 'https://example.org/wrong'),
    response('not-json'),
  ]) assert.deepEqual(await fetchOfficialCaseEvidence(id, { fetch: async () => res, now: clock }), { ok: false, code: 'INVALID_RESPONSE' });
  for (const res of [
    response('{}', { headers: { 'content-length': String(300 * 1024) } }),
    response('x'.repeat(256 * 1024 + 1)),
  ]) assert.deepEqual(await fetchOfficialCaseEvidence(id, { fetch: async () => res, now: clock }), { ok: false, code: 'RESPONSE_TOO_LARGE' });
  assert.deepEqual(await fetchOfficialCaseEvidence(id, { fetch: async () => response(JSON.stringify(raw)), now: () => new Date(NaN) }), { ok: false, code: 'INVALID_CLOCK' });
  console.log('official-case-evidence.test.ts: ok');
}
void run().catch(error => { console.error(error); process.exitCode = 1; });

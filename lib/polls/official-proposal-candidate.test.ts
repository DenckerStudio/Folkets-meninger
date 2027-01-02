import assert from 'node:assert/strict';
import { fetchOfficialProposalCandidate } from './official-proposal-candidate';
import { draftEvidenceSha256 } from './draft-evidence-contract';

const issue = '123456', session = '2026-2027', id = 'dok8-202627-123s';
const title = 'Dokument 8:123 S (2026-2027)';
const url = 'https://data.stortinget.no/eksport/';
const caseUrl = url + 'sak?sakid=' + issue + '&format=json';
const indexUrl = url + 'publikasjoner?publikasjontype=dok8&sesjonid=' + session + '&format=json';
const documentUrl = url + 'publikasjon?publikasjonid=' + id + '&format=html';
const clock = () => new Date('2027-01-02T12:00:00Z');
const ref = { eksport_id: id, lenke_tekst: title, type: 2, lenke_url: 'https://example.test/untrusted' };
const sampleCase = { id: Number(issue), tittel: 'Syntetisk forslag for en fiktiv ordning', status: 3,
  ferdigbehandlet: false, publikasjon_referanse_liste: [ref] };
const publication = { id, type: 2, tittel: title, publikasjonformat_liste: ['HTML','XML'],
  dato: '/Date(-62135596800000)/', tilgjengelig_dato: '/Date(1793019913000+0100)/' };
const index = { sesjon_id: session, publikasjoner_liste: [publication] };
const html = `<html class="krnl strtngt"><head><title>${title}</title><meta name="strtngt_publikasjon_type" content="Innstilling"><meta name="strtngt_dokument_status" content="komplett"></head><body>
<div class="strtngt_startseksjon"><span class="strtngt_kildedok">Dokument 8:123 S (2026–2027)</span></div>
<div><p>Dette er et fiktivt forslag som utelukkende brukes for å teste sikker kildeverifisering uten ekte politisk innhold.</p>
<p>Forslaget er ikke vedtatt. Syntetisk eksempel.</p><table><tr><td>Beløp</td><td>100 kroner</td></tr></table></div></body></html>`;
type Mock = { c?: unknown; i?: unknown; h?: string; wrongUrl?: boolean; wrongType?: boolean; contentLength?: string };
function response(body: string, media: string, href: string, opts: Mock): Response {
  const result = new Response(body, { headers: { 'content-type': media, ...(opts.contentLength ? { 'content-length': opts.contentLength } : {}) } });
  Object.defineProperty(result, 'url', { value: href });
  return result;
}
async function test(opts: Mock = {}) {
  const calls: string[] = [];
  const fetcher: typeof fetch = async (req, init) => {
    const href = String(req); calls.push(href);
    assert.equal(init?.redirect, 'error');
    assert.equal(init?.method, 'GET');
    if (href === caseUrl) return response(JSON.stringify(opts.c ?? sampleCase), 'application/json', href, {});
    assert.equal(init?.credentials, 'omit');
    if (href === indexUrl) return response(JSON.stringify(opts.i ?? index), 'application/json', href, {});
    assert.equal(href, documentUrl);
    return response(opts.h ?? html, opts.wrongType ? 'text/plain' : 'text/html',
      opts.wrongUrl ? 'https://wrong.test/' : href, opts);
  };
  const result = await fetchOfficialProposalCandidate(issue, session, id, { fetch: fetcher, now: clock });
  return { result, calls };
}
async function run() {
  const good = await test();
  assert.deepEqual(good.calls, [caseUrl,indexUrl,documentUrl]);
  assert.ok(good.result.ok);
  assert.equal(good.result.reviewRequired, true);
  assert.equal(good.result.publishedAt, null);
  assert.equal(good.result.rawCaseStatus, 3);
  assert.equal(good.result.caseFinalTreatment, false);
  assert.equal(good.result.documentDate, null);
  assert.equal(good.result.availableOrUpdatedAt, new Date(1793019913000).toISOString());
  assert.match(good.result.canonicalText, /Forslaget er ikke vedtatt/);
  assert.match(good.result.canonicalText, /Beløp\s+100 kroner/);
  assert.equal(good.result.sha256, draftEvidenceSha256(good.result.canonicalText));
  assert.doesNotMatch(good.result.canonicalText, /Innstilling|<p>|example.test/);
  const verify = async (opts: Mock, code: string, count: number) => {
    const v = await test(opts);
    assert.deepEqual(v.result,{ok:false,code}); assert.equal(v.calls.length,count);
  };
  await verify({ c: {...sampleCase,publikasjon_referanse_liste:[{...ref,eksport_id:null}]}},'REFERENCE_NOT_VERIFIED',1);
  await verify({ c: {...sampleCase,publikasjon_referanse_liste:[{...ref,type:6}]}},'REFERENCE_NOT_VERIFIED',1);
  await verify({ c: {...sampleCase,publikasjon_referanse_liste:[ref,ref]}},'CASE_UNAVAILABLE',1);
  await verify({ i: {...index,sesjon_id:'2025-2026'}},'INDEX_MISMATCH',2);
  await verify({ i: {...index,publikasjoner_liste:[publication,publication]}},'INDEX_MISMATCH',2);
  await verify({ i: {...index,publikasjoner_liste:[{...publication,tittel:'Wrong document'}]}},'INDEX_MISMATCH',2);
  const dated = await test({i:{...index,publikasjoner_liste:[{...publication,
    dato:'/Date(1793019913000+0100)/',tilgjengelig_dato:null}]}});
  assert.ok(dated.result.ok);
  assert.equal(dated.result.documentDate,'2026-10-26');
  assert.equal(dated.result.publishedAt,null);
  assert.equal(dated.result.availableOrUpdatedAt,null);
    await verify({ i: {...index,publikasjoner_liste:[{...publication,dato:'invalid'}]}},'INVALID_DATE_METADATA',3);
  await verify({ i: {...index,publikasjoner_liste:[{...publication,tilgjengelig_dato:'/Date(9999999999999+0100)/'}]}},'INVALID_DATE_METADATA',3);
  await verify({ h:html.replace('<title>'+title,'<title>another publication')},'DOCUMENT_MISMATCH',3);
  await verify({ h:html.replace('content="komplett"','content="partial"')},'DOCUMENT_MISMATCH',3);
  await verify({ h:html.replace('</body>','<script>bad()</script></body>')},'UNSUPPORTED_CONTENT',3);
  await verify({ h:html.replace('<p>Forslaget','<p onclick="bad()">Forslaget')},'UNSUPPORTED_CONTENT',3);
  await verify({ wrongUrl:true },'DOCUMENT_UNAVAILABLE',3);
  await verify({ wrongType:true },'DOCUMENT_UNAVAILABLE',3);
  await verify({ contentLength:'1048577' },'DOCUMENT_UNAVAILABLE',3);
  await verify({ h:html + 'x'.repeat(1024*1024) },'DOCUMENT_UNAVAILABLE',3);
  assert.deepEqual(await fetchOfficialProposalCandidate(issue,session,'https://example.test/',{
    fetch: async()=>{throw Error('must not request')},now:clock,
  }),{ok:false,code:'INVALID_INPUT'});
  console.log('official-proposal-candidate.test.ts: ok');
}
void run().catch(e=>{console.error(e);process.exitCode=1;});

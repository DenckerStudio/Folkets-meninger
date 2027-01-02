import assert from 'node:assert/strict';
import { draftEvidenceSha256 } from './draft-evidence-contract';
import { extractOfficialProposalItems } from './official-proposal-items';
import type { fetchOfficialProposalCandidate } from './official-proposal-candidate';

type Candidate = Extract<Awaited<ReturnType<typeof fetchOfficialProposalCandidate>>, {ok:true}>;
const issue='123456', session='2026-2027', exportId='dok8-202627-123s', host='https://data.stortinget.no/eksport/';
const now = new Date('2027-01-02T12:00:00Z');
const a='Stortinget ber regjeringen fremme forslag om en syntetisk ordning for gruppe A.';
const b='Stortinget ber regjeringen vurdere en annen syntetisk ordning. Kostnadene må utredes.';
const background='Bakgrunn\nStortinget ber regjeringen følge et tidligere fiktivt forslag.\nSyntetiske argumenter fra forslagsstiller.';
const make = (text:string, patch:Partial<Candidate> = {}):Candidate => ({
  ok:true,reviewRequired:true,issueId:issue,session,exportId,title:'Dokument 8:123 S (2026-2027)',
  caseUrl:host+'sak?sakid='+issue+'&format=json', caseScopeSha256:'a'.repeat(64),
  rawCaseStatus:3,caseFinalTreatment:false,
  indexUrl:host+'publikasjoner?publikasjontype=dok8&sesjonid='+session+'&format=json',
  documentUrl:host+'publikasjon?publikasjonid='+exportId+'&format=html',
  documentDate:null,availableOrUpdatedAt:null,publishedAt:null,retrievedAt:'2027-01-02T11:00:00.000Z',
  validUntil:'2027-01-03T11:00:00.000Z',canonicalText:text,sha256:draftEvidenceSha256(text),...patch,
});
const body = (items:string[] = [a,b]) => [background,'Forslag','På denne bakgrunn fremmes følgende','forslag:',...items,'18. desember 2026','Fiktiv Person'].join('\n');
const source = make(body());
const result = extractOfficialProposalItems(source,now);
assert.ok(result.ok);
assert.equal(result.canPublish,false);
assert.equal(result.sourceRole,'proposer_requests_only');
assert.equal(result.documentDate,null);
assert.equal(result.publishedAt,null);
assert.deepEqual(result.items.map(i=>i.quote),[a,b]);
assert.ok(result.items.every(i=>i.atomicity==='requires_editor_review'));
assert.ok(result.verifyBeforeDraft.includes('independent_for_and_against_sources'));
for(const i of result.items) {
  assert.equal(source.canonicalText.slice(i.startUtf16,i.endUtf16),i.quote);
  assert.equal(i.quoteSha256,draftEvidenceSha256(i.quote));
}
const expectHold = (v:Candidate,code:string)=>assert.deepEqual(extractOfficialProposalItems(v,now),{ok:false,code,reviewRequired:true,canPublish:false});
expectHold(make(body(),{sha256:'b'.repeat(64)}),'INVALID_SOURCE');
expectHold(make(body(),{documentUrl:'https://example.invalid/'}),'INVALID_SOURCE');
expectHold(make(body(),{validUntil:now.toISOString()}),'EXPIRED_SOURCE');
expectHold(make(body(),{caseFinalTreatment:true}),'CASE_NOT_ACTIVE');
expectHold(make(body(),{rawCaseStatus:1}),'CASE_NOT_ACTIVE');
const law='dok8-202627-123l';
expectHold(make(body(),{exportId:law,title:'Dokument 8:123 L (2026-2027)',documentUrl:host+'publikasjon?publikasjonid='+law+'&format=html'}),'UNSUPPORTED_DOCUMENT_KIND');
expectHold(make(body().replace('Forslag\n','Forslag\nForslag\n')),'AMBIGUOUS_PROPOSAL_BOUNDARY');
expectHold(make(body().replace('På denne bakgrunn fremmes følgende','Forslagene er')),'UNSUPPORTED_PROPOSAL_FORMAT');
expectHold(make(body([a,a])),'DUPLICATE_REQUEST');
expectHold(make(body([a,'Men dette er en fortsettelse.',b])),'UNSUPPORTED_PROPOSAL_FORMAT');
expectHold(make(body([a,b.slice(0,-1)])),'UNSUPPORTED_PROPOSAL_FORMAT');
expectHold(make(body().replace('18. desember 2026','Ukjent dato')),'AMBIGUOUS_PROPOSAL_BOUNDARY');
expectHold(make(body()+'\nDenne teksten er ikke en signatur.'),'AMBIGUOUS_PROPOSAL_BOUNDARY');
const combined = extractOfficialProposalItems(make(body().replace('følgende\nforslag:','følgende forslag:')),now);
assert.ok(combined.ok);
assert.equal(combined.items.length,2);
const withParenthetical = extractOfficialProposalItems(make(body([a,'Stortinget ber regjeringen, etter en syntetisk vurdering, fremme et forslag.'])),now);
assert.ok(withParenthetical.ok);
assert.equal(withParenthetical.items.length,2);
console.log('official-proposal-items.test.ts: ok');

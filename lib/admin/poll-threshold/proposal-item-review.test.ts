import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { draftEvidenceSha256 } from '@/lib/polls/draft-evidence-contract';
import type { fetchOfficialCaseEvidence } from '@/lib/polls/official-case-evidence';
import type { fetchOfficialProposalCandidate } from '@/lib/polls/official-proposal-candidate';
import { reviewOfficialProposalItems } from './proposal-item-review';

type Case = Extract<Awaited<ReturnType<typeof fetchOfficialCaseEvidence>>,{ok:true}>;
type Document = Extract<Awaited<ReturnType<typeof fetchOfficialProposalCandidate>>,{ok:true}>;
const host='https://data.stortinget.no/eksport/', issue='123456', session='2026-2027', exportId='dok8-202627-123s';
const now=()=>new Date('2027-01-02T12:00:00Z');
const title='Dokument 8:123 S (2026-2027)', text='Tittel: Syntetisk politisk kilde uten ekte saksinnhold';
const hash=draftEvidenceSha256(text), caseUrl=host+'sak?sakid='+issue+'&format=json';
const snapshot:Case={ok:true,source:{id:'stortinget-case:'+issue,issueId:issue,kind:'official_case',sourceIdentity:issue,
  title:'Syntetisk sak',publisher:'Stortinget',url:caseUrl,status:'case',publishedAt:null,
  retrievedAt:'2027-01-02T11:00:00.000Z',verifiedAt:'2027-01-02T11:00:00.000Z',validUntil:'2027-01-03T11:00:00.000Z',
  canonicalText:text,sha256:hash,verification:'verified',relation:'exact_case_verified'},rawStatus:3,finalTreatment:false,
  publicationReferences:[{exportId,title,type:2}]};
const documentText='Syntetisk fiktivt dokument\nForslag\nPå denne bakgrunn fremmes følgende forslag:\nStortinget ber regjeringen vurdere en syntetisk ordning.\n18. desember 2026\nFiktiv Person';
const doc:Document={ok:true,reviewRequired:true,issueId:issue,session,exportId,title,caseUrl,caseScopeSha256:hash,
  rawCaseStatus:3,caseFinalTreatment:false,indexUrl:host+'publikasjoner?publikasjontype=dok8&sesjonid='+session+'&format=json',
  documentUrl:host+'publikasjon?publikasjonid='+exportId+'&format=html',documentDate:null,
  availableOrUpdatedAt:null,publishedAt:null,retrievedAt:'2027-01-02T11:00:00.000Z',
  validUntil:'2027-01-03T11:00:00.000Z',canonicalText:documentText,sha256:draftEvidenceSha256(documentText)};
async function run() {
  async function review({eligible=[true,true],c=snapshot,d=doc,id=issue}:{
    eligible?:boolean[];c?:Case;d?:Document;id?:string;
  }={}) {
    const calls:string[]=[];
    let n=0;
    const result=await reviewOfficialProposalItems(id,{
      eligible:async got=>{assert.equal(got,issue);calls.push('eligibility');return eligible[n++]??false;},
      fetchCase:async got=>{assert.equal(got,issue);calls.push('case');return c;},
      fetchDocument:async (got,s,e)=>{assert.deepEqual([got,s,e],[issue,session,exportId]);calls.push('doc');return d;},
      now,
    });
    return {result,calls};
  }
  const ok=await review();
  assert.ok(ok.result.ok);
  assert.equal(ok.result.canPublish,false);
  assert.equal(ok.result.items.length,1);
  assert.deepEqual(ok.calls,['eligibility','case','doc','eligibility']);
  const invalid=await review({id:'https://example.invalid/'});
  assert.deepEqual(invalid.calls,[]);
  assert.equal(invalid.result.ok,false);
  const blocked=await review({eligible:[false]});
  assert.deepEqual(blocked.calls,['eligibility']);
  assert.equal(blocked.result.ok,false);
  const closed=await review({c:{...snapshot,finalTreatment:true}});
  assert.deepEqual(closed.calls,['eligibility','case']);
  assert.equal(closed.result.ok,false);
  const duplicate=await review({c:{...snapshot,publicationReferences:[...snapshot.publicationReferences,{exportId:'dok8-202627-124s',title:'Dokument 8:124 S (2026-2027)',type:2}]}});
  assert.deepEqual(duplicate.calls,['eligibility','case']);
  assert.equal(duplicate.result.ok,false);
  const law=await review({c:{...snapshot,publicationReferences:[{exportId:'dok8-202627-123l',title:'Dokument 8:123 L (2026-2027)',type:2}]}});
  assert.deepEqual(law.calls,['eligibility','case']);
  assert.equal(law.result.ok,false);
  const changed=await review({d:{...doc,caseScopeSha256:'b'.repeat(64)}});
  assert.deepEqual(changed.calls,['eligibility','case','doc']);
  assert.equal(changed.result.ok,false);
  const noLongerEligible=await review({eligible:[true,false]});
  assert.deepEqual(noLongerEligible.calls,['eligibility','case','doc','eligibility']);
  assert.equal(noLongerEligible.result.ok,false);
  // Mechanical checks complement the pure tests: guard before actual loader,
  // full-navigation link to the explicit case, not prefetch or runtime publishing.
  const page=readFileSync(join(process.cwd(),'apps/admin/app/dashboard/admin/innhold/sak-avstemninger/kilde/[id]/page.tsx'),'utf8');
  assert.ok(page.indexOf('await requireAdminPage(')<page.indexOf('await loadProposalItemReview('));
  const view=readFileSync(join(process.cwd(),'components/admin/sak-poll/proposal-item-review-view.tsx'),'utf8');
  assert.match(view,/Ingenting genereres eller publiseres/);
  const list=readFileSync(join(process.cwd(),'components/admin/sak-poll/source-poll-candidates-section.tsx'),'utf8');
  assert.match(list,/<a href=\{routes\.adminSak\+'\/kilde\/'\+candidate\.issueId\}/);
  const loader=readFileSync(join(process.cwd(),'lib/admin/poll-threshold/load-proposal-item-review.ts'),'utf8');
  assert.match(loader,/head:true/);
  assert.doesNotMatch(loader,/\.(?:insert|update|delete|upsert)\(/);
  console.log('proposal-item-review.test.ts: ok');
}
void run();

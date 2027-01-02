import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PendingBlogCaseReviewView } from '@/components/admin/editorial-insight/pending-case-review-view';
import { qualifyPendingCase, type PendingCaseEvidenceDeps } from '@/lib/blog/pending-case-qualification';
import { draftEvidenceSha256 } from '@/lib/polls/draft-evidence-contract';
import type { fetchOfficialCaseEvidence } from '@/lib/polls/official-case-evidence';
import type { fetchOfficialProposalCandidate } from '@/lib/polls/official-proposal-candidate';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { emptyCoverage, type LinkedBlogCoverageRow, type OfficialEditorialCandidate } from './official-candidates';
import { buildPendingBlogDraftPreview } from './pending-blog-draft-preview';
import { canReviewPendingBlogCandidate, reviewPendingBlogCase } from './pending-case-review';

(globalThis as typeof globalThis & { React: typeof React }).React = React;

type Case=Extract<Awaited<ReturnType<typeof fetchOfficialCaseEvidence>>,{ok:true}>;
type Document=Extract<Awaited<ReturnType<typeof fetchOfficialProposalCandidate>>,{ok:true}>;
type Qualified=Extract<Awaited<ReturnType<typeof qualifyPendingCase>>,{ok:true}>;
// Verified public ID/reference shape from the real case 200614. Bodies, claims
// and CMS rows below are deliberately synthetic test data, not real proposals.
const issue='200614',session='2026-2027',ref='Dokument 8:90 S (2026-2027)',exportId='dok8-202627-090s';
const title='Representantforslag om et syntetisk eksempel på et avgrenset politisk tiltak';
const host='https://data.stortinget.no/eksport/';
const caseUrl=host+'sak?sakid='+issue+'&format=json';
const documentUrl=host+'publikasjon?publikasjonid='+exportId+'&format=html';
const humanDocument='https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/'+session+'/'+exportId+'/';
const now=()=>new Date('2027-01-02T12:00:00.000Z');
const recent='2026-12-29T12:00:00.000Z';
const first='Stortinget ber regjeringen vurdere en syntetisk ordning.';
const second='Stortinget ber regjeringen legge frem en syntetisk utredning.';
const primaryText=[ref,title,'Syntetisk kildeinnhold '.repeat(30),'Forslag','På denne bakgrunn fremmes følgende forslag:',first,second,'18. desember 2026','Fiktiv Person'].join('\n');
const detail:StortingetSakDetail={id:200614,status:3,ferdigbehandlet:false,tittel:title,henvisning:ref,
  publikasjon_referanse_liste:[{eksport_id:exportId,lenke_tekst:ref,lenke_url:humanDocument,type:2,undertype:null}]};
const officialCaseText='Tittel: '+title+'\nHenvisning: '+ref;
const scopeHash=draftEvidenceSha256(officialCaseText);
const source:Case={ok:true,source:{id:'stortinget-case:'+issue,issueId:issue,kind:'official_case',sourceIdentity:issue,
  title:'Stortingets sak '+issue,publisher:'Stortinget',url:caseUrl,status:'case',publishedAt:null,
  retrievedAt:now().toISOString(),verifiedAt:now().toISOString(),validUntil:'2027-01-03T12:00:00.000Z',
  canonicalText:officialCaseText,sha256:scopeHash,verification:'verified',relation:'exact_case_verified'},
  rawStatus:3,finalTreatment:false,publicationReferences:[{exportId,title:ref,type:2}]};
const proposal:Document={ok:true,reviewRequired:true,issueId:issue,session,exportId,title:ref,caseUrl,caseScopeSha256:scopeHash,
  rawCaseStatus:3,caseFinalTreatment:false,indexUrl:host+'publikasjoner?publikasjontype=dok8&sesjonid='+session+'&format=json',
  documentUrl,documentDate:null,availableOrUpdatedAt:null,publishedAt:null,retrievedAt:now().toISOString(),
  validUntil:'2027-01-03T12:00:00.000Z',canonicalText:primaryText,sha256:draftEvidenceSha256(primaryText)};
const coverage=(patch:Partial<LinkedBlogCoverageRow>):LinkedBlogCoverageRow=>({
  id:'PRIVATE_CMS_FIXTURE',_status:'draft',title:'Syntetisk artikkel',sourceEvent:'sak-forklart:'+issue,
  relatedSakIds:[],relatedHoringIds:[],sources:[],expiredAt:null,review:{state:'ny'},...patch,
});
function sourceDeps(posts:LinkedBlogCoverageRow[]|null,overrides:Partial<PendingCaseEvidenceDeps>={}):PendingCaseEvidenceDeps {
  return {
    getCase:async ()=>({id:issue,title,status:'pending',last_updated_at:recent,sak_kind:'representantforslag'}),
    getOfficialCase:async ()=>detail,
    getOfficialDocument:async ()=>({url:humanDocument,fetchedUrl:documentUrl,text:primaryText}),
    getCoverage:async ()=>posts,
    ...overrides,
  };
}

async function run(){
  async function evaluate(options:{
    posts?:Array<LinkedBlogCoverageRow[]|null>;
    qualifyOverride?:Array<Partial<PendingCaseEvidenceDeps>>;
    snapshotPatch?:Partial<Qualified>[];
    caseResult?:Awaited<ReturnType<typeof fetchOfficialCaseEvidence>>;
    documentResult?:Awaited<ReturnType<typeof fetchOfficialProposalCandidate>>;
    caseId?:string;
  }={}){
    let reads=0;const calls:string[]=[];
    const result=await reviewPendingBlogCase(options.caseId??issue,{
      qualify:async id=>{
        calls.push('qualification');assert.equal(id,issue);
        const posts=options.posts?.[reads]===undefined?[]:options.posts[reads];
        const patch=options.snapshotPatch?.[reads];
        const q=await qualifyPendingCase(id,sourceDeps(posts,options.qualifyOverride?.[reads]),now());
        reads++;
        return q.ok && patch ? {...q,...patch} : q;
      },
      fetchCase:async id=>{calls.push('case');assert.equal(id,issue);return options.caseResult??source;},
      fetchDocument:async (id,s,x)=>{calls.push('document');assert.deepEqual([id,s,x],[issue,session,exportId]);return options.documentResult??proposal;},
      now,
    });
    return {result,calls};
  }

  const listCandidate:OfficialEditorialCandidate={kind:'case',id:issue,title,date:recent,sourceState:'pending',coverage:emptyCoverage()};
  assert.equal(canReviewPendingBlogCandidate(listCandidate),true);
  for(const bad of [{...listCandidate,kind:'hearing' as const},{...listCandidate,sourceState:'closed' as const},{...listCandidate,coverage:null},
    ...Object.keys(emptyCoverage()).map(key=>({...listCandidate,coverage:{...emptyCoverage(),[key]:1}}))]){
    assert.equal(canReviewPendingBlogCandidate(bad),false);
  }

  const good=await evaluate();
  assert.ok(good.result.ok);
  assert.deepEqual(good.calls,['qualification','case','document','qualification']);
  assert.equal(good.result.caseId,issue);
  assert.equal(good.result.candidateEventKey,'sak-forklart:'+issue);
  assert.equal(good.result.workingTitle,'Hva foreslås i '+ref+'?');
  assert.match(good.result.neutralLead,/under behandling/);
  assert.match(good.result.neutralLead,/ikke et vedtak/);
  assert.equal(good.result.sourceRole,'proposer_requests_only');
  assert.equal(good.result.thematicCoverage,'requires_editorial_review');
  assert.equal(good.result.reviewRequired,true);
  assert.equal(good.result.canCreateDraft,false);
  assert.equal(good.result.canPublish,false);
  assert.equal(good.result.autoGenerate,false);
  assert.equal(good.result.sourceSha256,proposal.sha256);
  assert.deepEqual(good.result.items.map(i=>i.quote),[first,second]);
  for(const item of good.result.items){
    assert.equal(item.quoteSha256,draftEvidenceSha256(item.quote));
    assert.equal(proposal.canonicalText.slice(item.startUtf16,item.endUtf16),item.quote);
  }
  assert.ok(!JSON.stringify(good.result).includes('PRIVATE_CMS_FIXTURE'));
  assert.ok(!JSON.stringify(good.result).includes('Syntetisk kildeinnhold'));
  // SSR visual-state smoke: only visible review content and navigational links,
  // no button/form that could create, generate, restore or publish a draft.
  const preview=buildPendingBlogDraftPreview(good.result,now());
  assert.ok(preview.ok);
  assert.equal(preview.mode,'deterministic_manuscript_preview');
  assert.equal(preview.title,good.result.workingTitle);
  assert.match(preview.excerpt.text,/under behandling/);
  assert.match(preview.context.text,/ikke vedtatt politikk/);
  assert.deepEqual(preview.proposals.map(item=>item.text),[first,second]);
  assert.deepEqual(preview.sources.map(s=>s.url),[good.result.officialCaseUrl,good.result.sourceUrl]);
  assert.equal(preview.aiUsed,false);
  assert.equal(preview.canCreateDraft,false);
  assert.equal(preview.canPublish,false);
  assert.equal(preview.autoGenerate,false);
  assert.ok(!('body_md' in preview) && !('source_event' in preview) && !('slug' in preview));
  const wrongItem={...good.result.items[0]!,quote:first+' Endret.'};
  const badPreviews=[
    {...good.result,items:[wrongItem]},
    {...good.result,items:[good.result.items[0]!,good.result.items[0]!]},
    {...good.result,items:[{...good.result.items[0]!,startUtf16:0}]},
    {...good.result,items:[{...good.result.items[0]!,id:'unbound'}]},
    {...good.result,sourceUrl:'https://example.test/'},
    {...good.result,sourceUrl:documentUrl.replace('090s','091s')},
    {...good.result,officialCaseUrl:good.result.officialCaseUrl.replace(issue,'200610')},
    {...good.result,sourceSha256:'a'.repeat(64)},
    {...good.result,validUntil:'2027-01-02T11:59:00.000Z'},
  ];
  for(const invalid of badPreviews) assert.equal(buildPendingBlogDraftPreview(invalid,now()).ok,false);
  assert.equal(buildPendingBlogDraftPreview(good.result,new Date(now().getTime()+301000)).ok,false);
  const html=renderToStaticMarkup(createElement(PendingBlogCaseReviewView,{result:good.result,preview}));
  assert.match(html,/Kildebasert artikkelkandidat/);
  assert.match(html,/Manusforhåndsvisning · ikke lagret · uten AI/);
  assert.match(html,/Dette vet vi ikke ennå/);
  assert.match(html,/Kilder til dette manuset/);
  assert.match(html,/href="#manus-kilde-1"/);
  assert.match(html,/href="#manus-kilde-2"/);
  assert.match(html,/det beviser ikke at temaet er udekket/);
  assert.match(html,/Ingen artikkel opprettes, genereres eller publiseres/);
  assert.match(html,/Uavklart før et bloggutkast kan godkjennes/);
  assert.equal((html.match(/<blockquote/g)??[]).length,2);
  assert.doesNotMatch(html,/<(?:button|form|input)\b|PRIVATE_CMS_FIXTURE|api\/ops\/blog\/drafts/);
  assert.ok(html.includes('publikasjonid='+exportId));
  const heldResult={
    ok:false,reason:'existing_blog_coverage',coverageAction:'recover_existing',
    reviewRequired:true,canCreateDraft:false,canPublish:false,autoGenerate:false,
  } as const;
  const heldPreview=buildPendingBlogDraftPreview(heldResult,now());
  assert.equal(heldPreview.ok,false);
  const heldHtml=renderToStaticMarkup(createElement(PendingBlogCaseReviewView,{result:heldResult,preview:heldPreview}));
  const staleHtml=renderToStaticMarkup(createElement(PendingBlogCaseReviewView,{result:good.result,preview:buildPendingBlogDraftPreview(good.result,new Date(now().getTime()+301000))}));
  assert.match(staleHtml,/Manusforhåndsvisning holdes tilbake/);
  assert.doesNotMatch(staleHtml,/<blockquote|<article|<button|Endret\./);
  const coverageHeld=renderToStaticMarkup(createElement(PendingBlogCaseReviewView,{
    result:{...heldResult,reason:'coverage_unavailable',coverageIssue:{code:'pagination_incomplete',partition:'active_drafts'}},
    preview:heldPreview,
  }));
  assert.match(coverageHeld,/CMS-listen kunne ikke leses fullstendig eller konsistent/);
  assert.match(coverageHeld,/Berørt del: aktive utkast/);
  assert.doesNotMatch(coverageHeld,/<blockquote|<article|<button/);
  assert.match(heldHtml,/Holdes tilbake/);
  assert.match(heldHtml,/Utløpt utkast/);
  assert.doesNotMatch(heldHtml,/<blockquote|<(?:button|form|input)\b/);

  const lifecycle: Array<[LinkedBlogCoverageRow[],string]> = [
    [[coverage({_status:'published',publishedAt:recent})],'already_recently_covered'],
    [[coverage({_status:'published',publishedAt:'2026-05-01T00:00:00Z'})],'assess_update'],
    [[coverage({})],'review_existing'],
    [[coverage({review:{state:'godkjent'}})],'review_existing'],
    [[coverage({expiredAt:recent})],'recover_existing'],
    [[coverage({review:{state:'avvist'}})],'hold_rejected'],
    [[coverage({expiredAt:undefined})],'verify_coverage'],
    // Exact official source citation catches an unlinked draft.
    [[coverage({sourceEvent:null,sources:[{label:'Kilde',url:humanDocument}]})],'review_existing'],
    // Exact reference in a title catches another unlinked existing article.
    [[coverage({sourceEvent:null,title:'Forklaring av '+ref})],'review_existing'],
  ];
  for(const [posts,action] of lifecycle){
    for(const phase of ['before','after']){
      const r=await evaluate({posts:phase==='before'?[posts]:[[],posts]});
      assert.equal(r.result.ok,false);
      if(r.result.ok)throw new Error('unexpected review');
      assert.equal(r.result.coverageAction,action);
      assert.equal(r.result.canCreateDraft,false);
      assert.equal(buildPendingBlogDraftPreview(r.result,now()).ok,false);
      assert.deepEqual(r.calls,phase==='before'?['qualification']:['qualification','case','document','qualification']);
      assert.ok(!JSON.stringify(r.result).includes('PRIVATE_CMS_FIXTURE'));
    }
  }
  for(const opts of [{posts:[null]},{posts:[[],null]}]){
    const r=await evaluate(opts);assert.equal(r.result.ok,false);
    if(!r.result.ok)assert.equal(r.result.reason,'coverage_unavailable');
  }
  assert.deepEqual((await evaluate({caseId:'https://example.test'})).calls,[]);
  const closed=await evaluate({qualifyOverride:[{getOfficialCase:async()=>({...detail,ferdigbehandlet:true})}]});
  assert.equal(closed.result.ok,false);assert.deepEqual(closed.calls,['qualification']);
  const sourceChanged=await evaluate({caseResult:{...source,source:{...source.source,canonicalText:'Tittel: Endret sak\nHenvisning: '+ref}}});
  assert.equal(sourceChanged.result.ok,false);assert.deepEqual(sourceChanged.calls,['qualification','case']);
  const changedDocument=await evaluate({documentResult:{...proposal,caseScopeSha256:'a'.repeat(64)}});
  assert.equal(changedDocument.result.ok,false);assert.deepEqual(changedDocument.calls,['qualification','case','document']);
  const changedAfter=await evaluate({qualifyOverride:[{},{
    getOfficialDocument:async()=>({url:humanDocument,fetchedUrl:documentUrl,text:primaryText+'Endret kildetekst.'}),
  }]});
  assert.equal(changedAfter.result.ok,false);
  if(!changedAfter.result.ok)assert.equal(changedAfter.result.reason,'source_conflict');
  const changedStatus=await evaluate({qualifyOverride:[{},{getOfficialCase:async()=>({...detail,ferdigbehandlet:true})}]});
  assert.equal(changedStatus.result.ok,false);
  const malformed=await evaluate({documentResult:{...proposal,canonicalText:primaryText.replace('Forslag\n','Forslag\nForslag\n'),
    sha256:draftEvidenceSha256(primaryText.replace('Forslag\n','Forslag\nForslag\n'))}});
  assert.equal(malformed.result.ok,false);
  if(!malformed.result.ok)assert.equal(malformed.result.reason,'unsupported_proposal_structure');
  const stale=await evaluate({snapshotPatch:[{case:{
    ...((await qualifyPendingCase(issue,sourceDeps([]),now()) as Qualified).case),verifiedAt:'2027-01-02T11:00:00.000Z',
  }}]});
  assert.equal(stale.result.ok,false);assert.deepEqual(stale.calls,['qualification']);

  const page=readFileSync(join(process.cwd(),'apps/admin/app/dashboard/admin/innsikt/kilde/[id]/page.tsx'),'utf8');
  assert.ok(page.indexOf('await requireAdminPage(')<page.indexOf('await loadPendingBlogCaseReview('));
  assert.match(page,/force-dynamic/);
  assert.ok(page.indexOf('await loadPendingBlogCaseReview(')<page.indexOf('buildPendingBlogDraftPreview(result'));
  const list=readFileSync(join(process.cwd(),'components/admin/editorial-insight/official-candidates-section.tsx'),'utf8');
  assert.match(list,/canReviewPendingBlogCandidate\(candidate\)[\s\S]*<a href=\{adminHubRoutes.innsikt\+'\/kilde\/'\+candidate.id\}/);
  const loader=readFileSync(join(process.cwd(),'lib/admin/editorial-insight/load-pending-case-review.ts'),'utf8');
  assert.match(loader,/qualify:id=>loadPendingCaseEvidence\(id,/);
  assert.match(loader,/onCoverageIssue:issue/);
  assert.match(loader,/fetchDocument:fetchOfficialProposalCandidate/);
  assert.doesNotMatch(loader,/createBlogDraft|generateWithAnswerLlm|\.(?:insert|update|delete|upsert)\(/);
  const view=readFileSync(join(process.cwd(),'components/admin/editorial-insight/pending-case-review-view.tsx'),'utf8');
  assert.match(view,/Ingen artikkel opprettes, genereres eller publiseres/);
  console.log('pending-case-review.test.ts: ok (read-only explicit admin source review)');
}
void run().catch(e=>{console.error(e);process.exitCode=1;});

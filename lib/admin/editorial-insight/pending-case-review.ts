/** One explicitly selected official pending case, review only. No CMS writes or AI. */
import type { BlogCoverageReadIssue } from './official-blog-coverage-scan';
import type { qualifyPendingCase } from '@/lib/blog/pending-case-qualification';
import { documentReferencesCanonicallyEqual, parseCanonicalDocumentRef } from '@/lib/blog/post-update-document-ref';
import { getStortingetSakUrl } from '@/lib/stortinget-horinger';
import { reviewOfficialProposalItems } from '@/lib/admin/poll-threshold/proposal-item-review';
import type { fetchOfficialCaseEvidence } from '@/lib/polls/official-case-evidence';
import type { fetchOfficialProposalCandidate } from '@/lib/polls/official-proposal-candidate';
import type { OfficialProposalItems } from '@/lib/polls/official-proposal-items';
import type { LinkedBlogCoverage, OfficialEditorialCandidate } from './official-candidates';

const ID = /^[1-9]\d{0,11}$/u;
const EXPORT = /^dok8-\d{6}-\d{1,4}s$/u;
const FIVE_MINUTES = 5 * 60_000;
const LOOKBACK = 30 * 86_400_000;
const COUNTS = ['recentPublished','olderPublished','pending','expired','rejected','unknown'] as const;
type Qualified = Extract<Awaited<ReturnType<typeof qualifyPendingCase>>, { ok:true }>;
type HoldReason =
  | 'invalid_case' | 'case_not_eligible' | 'coverage_unavailable' | 'existing_blog_coverage'
  | 'unsupported_document' | 'source_unavailable' | 'source_conflict' | 'unsupported_proposal_structure';
type CoverageAction = 'already_recently_covered' | 'review_existing' | 'hold_rejected' | 'recover_existing' | 'assess_update' | 'verify_coverage';
const reviewOnly = { reviewRequired: true, canCreateDraft: false, canPublish: false, autoGenerate: false } as const;
type Hold = { ok:false; reason:HoldReason; coverageAction?:CoverageAction; coverageIssue?:BlogCoverageReadIssue } & typeof reviewOnly;
const hold = (reason:HoldReason, coverageAction?:CoverageAction):Hold => ({
  ok:false, reason, ...(coverageAction ? {coverageAction} : {}), ...reviewOnly,
});
export type PendingBlogCaseReview =
  | Hold
  | ({
    ok:true;
    candidateEventKey:string;
    caseId:string;
    officialTitle:string;
    reference:string;
    officialCaseUrl:string;
    workingTitle:string;
    neutralLead:string;
    sourceUrl:string;
    sourceSha256:string;
    caseScopeSha256:string;
    verifiedAt:string;
    validUntil:string;
    sourceRole:'proposer_requests_only';
    items:OfficialProposalItems['items'];
    thematicCoverage:'requires_editorial_review';
    unknowns: readonly ['current_law_and_status','affected_groups_and_practical_effects','costs_and_uncertainty','independent_for_and_against_sources'];
  } & typeof reviewOnly);

type Dependencies = {
  qualify:(caseId:string)=>ReturnType<typeof qualifyPendingCase>;
  fetchCase:typeof fetchOfficialCaseEvidence;
  fetchDocument:typeof fetchOfficialProposalCandidate;
  now:()=>Date;
};

function zeroCoverage(coverage:LinkedBlogCoverage|null):boolean {
  return Boolean(coverage && COUNTS.every(key=>coverage[key]===0));
}

/** Approximate list-level signal only; the explicit review rechecks exact identity and CMS. */
export function canReviewPendingBlogCandidate(candidate:OfficialEditorialCandidate):boolean {
  return candidate.kind==='case' && candidate.sourceState==='pending' && ID.test(candidate.id) &&
    zeroCoverage(candidate.coverage);
}

function coverageAction(coverage:LinkedBlogCoverage):CoverageAction|null {
  if (!coverage || COUNTS.some(key=>!Number.isSafeInteger(coverage[key]) || coverage[key]<0) || coverage.unknown) return 'verify_coverage';
  if (coverage.recentPublished) return 'already_recently_covered';
  if (coverage.pending) return 'review_existing';
  if (coverage.rejected) return 'hold_rejected';
  if (coverage.expired) return 'recover_existing';
  if (coverage.olderPublished) return 'assess_update';
  return null;
}

function fresh(timestamp:string, now:number, age:number):boolean {
  const ms=Date.parse(timestamp);
  return Number.isFinite(ms) && ms<=now && now-ms<=age;
}

function sourceExportId(url:string):string|null {
  try {
    const u=new URL(url);
    if (u.username || u.password || u.hash) return null;
    if (u.origin==='https://data.stortinget.no' && u.pathname==='/eksport/publikasjon' &&
        u.searchParams.getAll('publikasjonid').length===1) {
      const id=u.searchParams.get('publikasjonid');
      return id && EXPORT.test(id) ? id : null;
    }
    if (u.origin==='https://www.stortinget.no' || u.origin==='https://stortinget.no') {
      const match=/^\/no\/saker-og-publikasjoner\/publikasjoner\/representantforslag\/20\d{2}-20\d{2}\/(dok8-\d{6}-\d{1,4}s)\/?$/iu.exec(u.pathname);
      return match && EXPORT.test(match[1]!) ? match[1]! : null;
    }
  } catch { /* Invalid URL is not evidence. */ }
  return null;
}

type Snapshot = { evidence:Qualified; exportId:string };
function checkedSnapshot(result:Awaited<ReturnType<typeof qualifyPendingCase>>, id:string, now:number):Snapshot|Hold {
  if (!result.ok) return hold(result.reason==='cms_coverage_unavailable' ? 'coverage_unavailable' :
    result.status===404 || result.reason==='case_not_recent' ? 'case_not_eligible' : 'source_unavailable');
  const c=result.case,p=result.primarySource;
  if (result.mode!=='editorial_discovery_only' || result.autoGenerate!==false ||
      result.candidateEventKey!=='sak-forklart:'+id || c.id!==id || c.sourceState!=='pending' ||
      c.officialUrl!==getStortingetSakUrl(id) || !c.title.trim() ||
      !fresh(c.verifiedAt,now,FIVE_MINUTES) || !fresh(c.registeredUpdateDate,now,LOOKBACK)) return hold('source_conflict');
  const action=coverageAction(result.lifecycle);
  if (action) return hold(action==='verify_coverage' ? 'coverage_unavailable' : 'existing_blog_coverage',action);
  if (result.nextAction!=='editorial_fact_check' || result.thematicCoverage!=='requires_editorial_review') return hold('coverage_unavailable');
  const ref=parseCanonicalDocumentRef(c.reference);
  if (!ref || ref.kind!=='dokument_8' || ref.suffix!=='S' ||
      ref.sessionStart<2000 || ref.sessionEnd!==ref.sessionStart+1 ||
      p.documentKind!=='representantforslag' || !documentReferencesCanonicallyEqual(p.reference,c.reference)) return hold('unsupported_document');
  const fromUrl=sourceExportId(p.url),fromFetch=sourceExportId(p.fetchedUrl);
  if (!fromUrl || !fromFetch || fromUrl!==fromFetch ||
      typeof p.excerpt!=='string' || p.excerpt.length<300 || p.excerpt.length>8000 ||
      typeof p.excerptTruncated!=='boolean') return hold('source_conflict');
  return { evidence:result, exportId:fromUrl };
}

function unchanged(a:Snapshot,b:Snapshot):boolean {
  const x=a.evidence,y=b.evidence;
  return a.exportId===b.exportId && x.case.id===y.case.id && x.case.title===y.case.title &&
    documentReferencesCanonicallyEqual(x.case.reference,y.case.reference) &&
    x.case.registeredUpdateDate===y.case.registeredUpdateDate &&
    x.primarySource.url===y.primarySource.url && x.primarySource.fetchedUrl===y.primarySource.fetchedUrl &&
    x.primarySource.excerpt===y.primarySource.excerpt && x.primarySource.excerptTruncated===y.primarySource.excerptTruncated &&
    Date.parse(y.case.verifiedAt)>=Date.parse(x.case.verifiedAt);
}

/** Reuse the exact proposal-source review, but with blog lifecycle eligibility,
 * not poll existence. Successful result is only an editorial article candidate. */
export async function reviewPendingBlogCase(caseId:string,deps:Dependencies):Promise<PendingBlogCaseReview> {
  if (!ID.test(caseId)) return hold('invalid_case');
  try {
    const before=checkedSnapshot(await deps.qualify(caseId),caseId,deps.now().getTime());
    if ('ok' in before) return before;
    const state:{started:boolean; after:Snapshot|null; reason:Hold|null; sourceChanged:boolean}={
      started:false,after:null,reason:null,sourceChanged:false,
    };
    const packet=await reviewOfficialProposalItems(caseId,{
      eligible:async id=>{
        if (id!==caseId) return false;
        if (!state.started) {state.started=true;return true;}
        const current=checkedSnapshot(await deps.qualify(id),id,deps.now().getTime());
        if ('ok' in current) {state.reason=current;return false;}
        if (!unchanged(before,current)) {state.reason=hold('source_conflict');return false;}
        state.after=current;
        return true;
      },
      fetchCase:async id=>{
        const source=await deps.fetchCase(id);
        if (!source.ok) return source;
        const lines=source.source.canonicalText.split('\n');
        if (lines[0]!=='Tittel: '+before.evidence.case.title ||
            !lines.some(line=>line.startsWith('Henvisning: ') &&
              documentReferencesCanonicallyEqual(line.slice('Henvisning: '.length),before.evidence.case.reference)) ||
            !source.publicationReferences.some(ref=>ref.exportId===before.exportId &&
              documentReferencesCanonicallyEqual(ref.title,before.evidence.case.reference))) {
          state.sourceChanged=true;
          return {ok:false,code:'CASE_MISMATCH'};
        }
        return source;
      },
      fetchDocument:deps.fetchDocument,
      now:deps.now,
    });
    if (!packet.ok) {
      if (state.reason) return state.reason;
      if (state.sourceChanged || packet.reason==='SOURCE_UNAVAILABLE_OR_CHANGED') return hold('source_conflict');
      if (packet.reason==='NO_UNAMBIGUOUS_PROPOSAL') return hold('unsupported_document');
      if (packet.reason==='UNSUPPORTED_PROPOSAL_STRUCTURE') return hold('unsupported_proposal_structure');
      return hold('source_unavailable');
    }
    const after=state.after;
    const now=deps.now().getTime();
    if (!after || packet.issueId!==caseId || packet.exportId!==before.exportId ||
        !documentReferencesCanonicallyEqual(packet.sourceTitle,after.evidence.case.reference) ||
        !fresh(packet.retrievedAt,now,FIVE_MINUTES) || !Number.isFinite(Date.parse(packet.validUntil)) ||
        Date.parse(packet.validUntil)<=now || Date.parse(packet.retrievedAt)<Date.parse(before.evidence.case.verifiedAt) ||
        Date.parse(after.evidence.case.verifiedAt)<Date.parse(packet.retrievedAt) ||
        !fresh(after.evidence.case.verifiedAt,now,FIVE_MINUTES)) return hold('source_conflict');
    return {
      ok:true,...reviewOnly,candidateEventKey:after.evidence.candidateEventKey,caseId,
      officialTitle:after.evidence.case.title,reference:packet.sourceTitle,officialCaseUrl:after.evidence.case.officialUrl,
      workingTitle:'Hva foreslås i '+packet.sourceTitle+'?',
      neutralLead:'Saken er registrert som under behandling hos Stortinget. Originaldokumentet viser hva forslagsstillerne ber om, ikke et vedtak.',
      sourceUrl:packet.sourceUrl,sourceSha256:packet.sourceSha256,caseScopeSha256:packet.caseScopeSha256,
      verifiedAt:packet.retrievedAt,validUntil:packet.validUntil,sourceRole:packet.sourceRole,items:packet.items,
      thematicCoverage:'requires_editorial_review',
      unknowns:['current_law_and_status','affected_groups_and_practical_effects','costs_and_uncertainty','independent_for_and_against_sources'],
    };
  } catch { return hold('source_unavailable'); }
}

import 'server-only';
import { loadPendingCaseEvidence } from '@/lib/blog/load-pending-case-evidence';
import { fetchOfficialCaseEvidence } from '@/lib/polls/official-case-evidence';
import { fetchOfficialProposalCandidate } from '@/lib/polls/official-proposal-candidate';
import type { BlogCoverageReadIssue } from './official-blog-coverage-scan';
import { reviewPendingBlogCase } from './pending-case-review';

/** Explicit admin navigation only; read-only current source and CMS metadata. */
export async function loadPendingBlogCaseReview(caseId:string) {
  const diagnostic:{issue?:BlogCoverageReadIssue}={};
  const result=await reviewPendingBlogCase(caseId,{
    qualify:id=>loadPendingCaseEvidence(id,{onCoverageIssue:issue=>{diagnostic.issue=issue;}}),
    fetchCase:fetchOfficialCaseEvidence,
    fetchDocument:fetchOfficialProposalCandidate,
    now:()=>new Date(),
  });
  return !result.ok&&result.reason==='coverage_unavailable'&&diagnostic.issue
    ? {...result,coverageIssue:diagnostic.issue}
    : result;
}

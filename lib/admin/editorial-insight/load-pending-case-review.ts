import 'server-only';
import { loadPendingCaseEvidence } from '@/lib/blog/load-pending-case-evidence';
import { fetchOfficialCaseEvidence } from '@/lib/polls/official-case-evidence';
import { fetchOfficialProposalCandidate } from '@/lib/polls/official-proposal-candidate';
import { reviewPendingBlogCase } from './pending-case-review';

/** Explicit admin navigation only; read-only current source and CMS metadata. */
export function loadPendingBlogCaseReview(caseId:string) {
  return reviewPendingBlogCase(caseId,{
    qualify:loadPendingCaseEvidence,
    fetchCase:fetchOfficialCaseEvidence,
    fetchDocument:fetchOfficialProposalCandidate,
    now:()=>new Date(),
  });
}

/** Review only: one explicitly selected case, one official Document 8 source. */
import type { fetchOfficialCaseEvidence } from '@/lib/polls/official-case-evidence';
import type { fetchOfficialProposalCandidate } from '@/lib/polls/official-proposal-candidate';
import { extractOfficialProposalItems, type OfficialProposalItems } from '@/lib/polls/official-proposal-items';

type Reason = 'INVALID_CASE' | 'CASE_NOT_ELIGIBLE' | 'CASE_UNAVAILABLE' |
  'NO_UNAMBIGUOUS_PROPOSAL' | 'SOURCE_UNAVAILABLE_OR_CHANGED' |
  'UNSUPPORTED_PROPOSAL_STRUCTURE';
export type ProposalItemReviewResult = OfficialProposalItems | { ok:false; reason:Reason; canPublish:false; reviewRequired:true };
const hold = (reason: Reason): ProposalItemReviewResult => ({ ok:false, reason, canPublish:false, reviewRequired:true });
type Dependencies = {
  eligible: (issueId: string, now: Date) => Promise<boolean>;
  fetchCase: typeof fetchOfficialCaseEvidence;
  fetchDocument: typeof fetchOfficialProposalCandidate;
  now: () => Date;
};

/** Require a recent pending cached case with no linked poll both before and after
 * the up-to-four official requests. No automatic loading or content generation.
 */
export async function reviewOfficialProposalItems(issueId: string, deps: Dependencies): Promise<ProposalItemReviewResult> {
  if (!/^[1-9]\d{0,11}$/u.test(issueId)) return hold('INVALID_CASE');
  try {
    if (!await deps.eligible(issueId,deps.now())) return hold('CASE_NOT_ELIGIBLE');
    const source = await deps.fetchCase(issueId);
    if (!source.ok || source.source.issueId !== issueId || source.finalTreatment !== false ||
        ![2,3].includes(source.rawStatus)) return hold('CASE_UNAVAILABLE');
    const docs = source.publicationReferences.filter(r => r.type === 2 || r.type === 'dok8');
    if (docs.length !== 1) return hold('NO_UNAMBIGUOUS_PROPOSAL');
    const ref = docs[0]!;
    const match = /^Dokument 8:\d{1,4} S \((20\d{2})-(20\d{2})\)$/u.exec(ref.title);
    if (!match || Number(match[2]) !== Number(match[1]) + 1 || !ref.exportId ||
        !/^dok8-\d{6}-\d{1,4}s$/u.test(ref.exportId) ||
        !ref.exportId.startsWith('dok8-' + match[1] + match[2].slice(2) + '-'))
      return hold('NO_UNAMBIGUOUS_PROPOSAL');
    const doc = await deps.fetchDocument(issueId, match[1]+'-'+match[2], ref.exportId);
    if (!doc.ok || doc.issueId !== issueId || doc.exportId !== ref.exportId ||
        doc.caseScopeSha256 !== source.source.sha256 || doc.rawCaseStatus !== source.rawStatus ||
        doc.caseFinalTreatment !== source.finalTreatment) return hold('SOURCE_UNAVAILABLE_OR_CHANGED');
    const packet = extractOfficialProposalItems(doc,deps.now());
    if (!packet.ok) return hold('UNSUPPORTED_PROPOSAL_STRUCTURE');
    if (!await deps.eligible(issueId,deps.now())) return hold('CASE_NOT_ELIGIBLE');
    return packet;
  } catch {
    return hold('SOURCE_UNAVAILABLE_OR_CHANGED');
  }
}

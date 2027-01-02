import { notFound } from 'next/navigation';
import { AdminE2eShell } from '@/admin-components/admin-e2e-shell';
import { ProposalItemReviewView } from '@/components/admin/sak-poll/proposal-item-review-view';
import type { ProposalItemReviewResult } from '@/lib/admin/poll-threshold/proposal-item-review';

export const dynamic = 'force-dynamic';

const quote = 'Stortinget ber regjeringen vurdere en syntetisk, helt fiktiv ordning for gruppe A.';
const another = 'Stortinget ber regjeringen utrede en annen fiktiv ordning; kostnadene er ikke kjent.';
const fixture:ProposalItemReviewResult={ok:true,reviewRequired:true,canPublish:false,sourceRole:'proposer_requests_only',
  issueId:'123456',exportId:'dok8-202627-123s',sourceTitle:'Syntetisk dokument',
  sourceUrl:'https://example.invalid/syntetisk-kilde',sourceSha256:'a'.repeat(64),caseScopeSha256:'b'.repeat(64),
  retrievedAt:'2027-01-02T11:00:00Z',validUntil:'2027-01-03T11:00:00Z',documentDate:null,publishedAt:null,
  items:[quote,another].map((q,i)=>({id:'fixture-'+i,quote:q,quoteSha256:'a'.repeat(64),startUtf16:0,endUtf16:q.length,atomicity:'requires_editor_review'})),
  verifyBeforeDraft:['measure_atomicity','current_law_and_status','affected_groups_and_practical_effects','costs_and_uncertainty','independent_for_and_against_sources']};

export default async function ProposalItemReviewE2e({searchParams}:{searchParams:Promise<{hold?:string}>}) {
  if (process.env['FM_ADMIN_PROPOSAL_REVIEW_E2E'] !== '1') notFound();
  const {hold}=await searchParams;
  const result:ProposalItemReviewResult=hold==='1'?{ok:false,reason:'UNSUPPORTED_PROPOSAL_STRUCTURE',canPublish:false,reviewRequired:true}:fixture;
  return <AdminE2eShell><ProposalItemReviewView result={result}/></AdminE2eShell>;
}

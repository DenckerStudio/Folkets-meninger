import { requireAdminPage } from '@/lib/admin/gate';
import { loadProposalItemReview } from '@/lib/admin/poll-threshold/load-proposal-item-review';
import { ProposalItemReviewView } from '@/components/admin/sak-poll/proposal-item-review-view';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default async function ProposalItemReviewPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  await requireAdminPage(routes.adminSak);
  const result=await loadProposalItemReview(id);
  return <ProposalItemReviewView result={result} />;
}

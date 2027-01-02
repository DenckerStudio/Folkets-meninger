import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { loadPendingBlogCaseReview } from '@/lib/admin/editorial-insight/load-pending-case-review';
import { PendingBlogCaseReviewView } from '@/components/admin/editorial-insight/pending-case-review-view';

export const dynamic = 'force-dynamic';

export default async function PendingBlogCaseReviewPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  await requireAdminPage(adminHubRoutes.innsikt);
  const result=await loadPendingBlogCaseReview(id);
  return <PendingBlogCaseReviewView result={result}/>;
}

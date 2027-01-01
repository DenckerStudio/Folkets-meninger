import 'server-only';

import { fetchEditorialQueueItems, type EditorialQueueReadIssue } from '@/lib/admin/redaksjonspult/fetch-queue';
import { countOrdVsHandlingPendingReviewExact } from '@/lib/admin/ord-vs-handling/service';
import { projectAdminDrafts, unavailableDrafts, type AdminOversiktDrafts } from '@/lib/admin/oversikt/draft-projection';

export type { GodkjenningPendingBucketId, GodkjenningPendingBucket } from '@/lib/admin/oversikt/draft-projection';

/** Same approval predicate as the queue, but counts are a bounded loaded view. */
export async function loadGodkjenningPendingBreakdown(): Promise<AdminOversiktDrafts> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return unavailableDrafts();
  try {
    const issues: EditorialQueueReadIssue[]=[];
    const [queueItems,ordCount]=await Promise.all([
      fetchEditorialQueueItems({includeExpiredBlog:false,includeAvvistBlog:false,approvalQueueOnly:true,onReadIssue:issue=>issues.push(issue)}),
      countOrdVsHandlingPendingReviewExact().catch(()=>null),
    ]);
    return projectAdminDrafts(queueItems,issues,ordCount);
  } catch (error) {
    console.error('[godkjenning] pending breakdown failed',error);
    return unavailableDrafts();
  }
}

/** Existing sidebar badge is a loaded queue count; no badge on unavailable data. */
export async function countGodkjenningPending(): Promise<number> {
  return (await loadGodkjenningPendingBreakdown()).totalLoaded ?? 0;
}

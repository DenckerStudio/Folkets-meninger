import 'server-only';

import { countPendingEditorialQueueItems } from '@/lib/admin/godkjenning/pending-count-queue';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import { countOrdVsHandlingPendingReview } from '@/lib/admin/ord-vs-handling/service';

/** Antall utkast som venter på redaksjonell handling i felles innboks. */
export async function countGodkjenningPending(): Promise<number> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return 0;
  }

  try {
    const [queueItems, ordVsHandlingPending] = await Promise.all([
      fetchEditorialQueueItems({ includeExpiredBlog: false, includeAvvistBlog: false }),
      countOrdVsHandlingPendingReview().catch(() => 0),
    ]);

    let total = countPendingEditorialQueueItems(queueItems);
    total += ordVsHandlingPending;

    return total;
  } catch (error) {
    console.error('[godkjenning] pending count failed', error);
    return 0;
  }
}
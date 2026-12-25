import 'server-only';

import { listAiSummariesForReview } from '@/lib/admin/ai-summary-review';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import { siteFeedbackHasSuggestion } from '@/lib/admin/site-feedback/suggestion-display';
import { listSiteFeedbackForAdmin } from '@/lib/admin/site-feedback/service';
import { listIssueTranslationsForAdmin } from '@/lib/issue-translations/admin-service';
import { countOrdVsHandlingPendingReview } from '@/lib/admin/ord-vs-handling/service';
import { listSystemPollDrafts } from '@/lib/polls/service';

function isQueueItemPending(status: string): boolean {
  return status !== 'utløpt' && status !== 'avvist';
}

/** Antall utkast som venter på redaksjonell handling i felles innboks. */
export async function countGodkjenningPending(): Promise<number> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return 0;
  }

  try {
    const [queueItems, summaries, translations, systemPolls, innspillPage, ordVsHandlingPending] =
      await Promise.all([
      fetchEditorialQueueItems({ includeExpiredBlog: false, includeAvvistBlog: false }),
      listAiSummariesForReview(120).catch(() => []),
      listIssueTranslationsForAdmin().catch(() => []),
      listSystemPollDrafts(80).catch(() => []),
      listSiteFeedbackForAdmin({ page: 1, pageSize: 100, status: 'ny' }).catch(() => ({
        items: [],
        total: 0,
        page: 1,
        pageSize: 100,
      })),
      countOrdVsHandlingPendingReview().catch(() => 0),
    ]);

    let total = queueItems.filter((item) => isQueueItemPending(item.status)).length;

    total += summaries.filter(
      (row) => row.reviewLookupOk && row.reviewMark == null,
    ).length;

    total += translations.filter((row) => !row.published).length;

    total += systemPolls.length;

    const suggestionRows = innspillPage.items.filter((row) => siteFeedbackHasSuggestion(row));
    total += suggestionRows.length;

    total += ordVsHandlingPending;

    return total;
  } catch (error) {
    console.error('[godkjenning] pending count failed', error);
    return 0;
  }
}
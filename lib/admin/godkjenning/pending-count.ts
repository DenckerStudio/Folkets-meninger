import 'server-only';

import { listAiSummariesForReview } from '@/lib/admin/ai-summary-review';
import { adminHubRoutes, godkjenningHref, type GodkjenningInboxType } from '@/lib/admin/hub-routes';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import {
  EDITORIAL_CONTENT_TYPE_LABELS,
  EDITORIAL_QUEUE_CONTENT_TYPES,
  type EditorialQueueContentType,
  type EditorialQueueItem,
} from '@/lib/admin/redaksjonspult/types';
import { siteFeedbackHasSuggestion } from '@/lib/admin/site-feedback/suggestion-display';
import { listSiteFeedbackForAdmin } from '@/lib/admin/site-feedback/service';
import { listIssueTranslationsForAdmin } from '@/lib/issue-translations/admin-service';
import { countOrdVsHandlingPendingReview } from '@/lib/admin/ord-vs-handling/service';

export type GodkjenningPendingBucketId =
  | EditorialQueueContentType
  | 'sammendrag'
  | 'oversettelser'
  | 'innspill-forslag'
  | 'ord-vs-handling';

export type GodkjenningPendingBucket = {
  bucketId: GodkjenningPendingBucketId;
  label: string;
  pendingCount: number;
  nextHref: string | null;
  nextTitle: string | null;
  /** Paneltyper åpner innboks, redaksjonskø bruker «Åpne neste». */
  openAction: 'neste' | 'innboks';
};

function isQueueItemPending(status: string): boolean {
  return status !== 'utløpt' && status !== 'avvist';
}

function pickNextQueueItem(items: EditorialQueueItem[]): EditorialQueueItem | null {
  if (items.length === 0) return null;
  return (
    [...items].sort(
      (a, b) => b.priority - a.priority || b.updatedAt.localeCompare(a.updatedAt),
    )[0] ?? null
  );
}

type GodkjenningPendingData = Awaited<ReturnType<typeof loadGodkjenningPendingData>>;

async function loadGodkjenningPendingData() {
  const [queueItems, summaries, translations, innspillPage, ordVsHandlingPending] =
    await Promise.all([
      fetchEditorialQueueItems({ includeExpiredBlog: false, includeAvvistBlog: false }),
      listAiSummariesForReview(120).catch(() => []),
      listIssueTranslationsForAdmin().catch(() => []),
      listSiteFeedbackForAdmin({ page: 1, pageSize: 100, status: 'ny' }).catch(() => ({
        items: [],
        total: 0,
        page: 1,
        pageSize: 100,
      })),
      countOrdVsHandlingPendingReview().catch(() => 0),
    ]);

  return {
    queueItems,
    summaries,
    translations,
    innspillPage,
    ordVsHandlingPending,
  };
}

function computeGodkjenningPendingBuckets(data: GodkjenningPendingData): GodkjenningPendingBucket[] {
  const pendingQueue = data.queueItems.filter((item) => isQueueItemPending(item.status));

  const editorialBuckets: GodkjenningPendingBucket[] = EDITORIAL_QUEUE_CONTENT_TYPES.map(
    (contentType) => {
      const ofType = pendingQueue.filter((row) => row.contentType === contentType);
      const next = pickNextQueueItem(ofType);
      return {
        bucketId: contentType,
        label: EDITORIAL_CONTENT_TYPE_LABELS[contentType],
        pendingCount: ofType.length,
        nextHref: next?.reviewHref ?? null,
        nextTitle: next?.title ?? null,
        openAction: 'neste' as const,
      };
    },
  );

  const summaryCount = data.summaries.filter(
    (row) => row.reviewLookupOk && row.reviewMark == null,
  ).length;

  const translationCount = data.translations.filter((row) => !row.published).length;

  const innspillCount = data.innspillPage.items.filter((row) => siteFeedbackHasSuggestion(row)).length;

  const panelTypes: Array<{
    bucketId: Exclude<GodkjenningPendingBucketId, EditorialQueueContentType | 'ord-vs-handling'>;
    type: GodkjenningInboxType;
    label: string;
  }> = [
    { bucketId: 'sammendrag', type: 'sammendrag', label: 'Sammendrag' },
    { bucketId: 'oversettelser', type: 'oversettelser', label: 'Oversettelser' },
    { bucketId: 'innspill-forslag', type: 'innspill-forslag', label: 'Innspill-forslag' },
  ];

  const panelBuckets: GodkjenningPendingBucket[] = panelTypes.map(({ bucketId, type, label }) => {
    const count =
      type === 'sammendrag'
        ? summaryCount
        : type === 'oversettelser'
          ? translationCount
          : innspillCount;
    return {
      bucketId,
      label,
      pendingCount: count,
      nextHref: count > 0 ? godkjenningHref(type, { visning: 'innboks' }) : null,
      nextTitle: null,
      openAction: 'innboks' as const,
    };
  });

  const ordCount = data.ordVsHandlingPending;
  const ordBucket: GodkjenningPendingBucket = {
    bucketId: 'ord-vs-handling',
    label: 'Ord vs. handling',
    pendingCount: ordCount,
    nextHref: ordCount > 0 ? adminHubRoutes.innhold.ordVsHandling : null,
    nextTitle: null,
    openAction: 'innboks',
  };

  return [...editorialBuckets, ...panelBuckets, ordBucket];
}

/** Samme tall som Utkastkø-merket i sidemenyen. */
export async function countGodkjenningPending(): Promise<number> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return 0;
  }

  try {
    const data = await loadGodkjenningPendingData();
    const buckets = computeGodkjenningPendingBuckets(data);
    return buckets.reduce((sum, row) => sum + row.pendingCount, 0);
  } catch (error) {
    console.error('[godkjenning] pending count failed', error);
    return 0;
  }
}

export async function loadGodkjenningPendingBreakdown(): Promise<{
  status: 'ready' | 'unavailable';
  items: GodkjenningPendingBucket[];
  totalPending: number;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 'unavailable', items: [], totalPending: 0 };
  }

  try {
    const data = await loadGodkjenningPendingData();
    const items = computeGodkjenningPendingBuckets(data);
    const totalPending = items.reduce((sum, row) => sum + row.pendingCount, 0);
    return { status: 'ready', items, totalPending };
  } catch (error) {
    console.error('[godkjenning] pending breakdown failed', error);
    return { status: 'unavailable', items: [], totalPending: 0 };
  }
}
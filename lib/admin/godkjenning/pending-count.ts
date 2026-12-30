import 'server-only';

import { adminHubRoutes, godkjenningHref, type GodkjenningInboxType } from '@/lib/admin/hub-routes';
import { countPendingEditorialQueueItems } from '@/lib/admin/godkjenning/pending-count-queue';
import { editorialQueueItemNeedsOwnerApproval } from '@/lib/admin/godkjenning/queue-approval';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import {
  EDITORIAL_CONTENT_TYPE_LABELS,
  EDITORIAL_QUEUE_CONTENT_TYPES,
  type EditorialQueueContentType,
  type EditorialQueueItem,
} from '@/lib/admin/redaksjonspult/types';
import { countOrdVsHandlingPendingReview } from '@/lib/admin/ord-vs-handling/service';

export type GodkjenningPendingBucketId =
  | EditorialQueueContentType
  | 'oversettelser'
  | 'ord-vs-handling';

export type GodkjenningPendingBucket = {
  bucketId: GodkjenningPendingBucketId;
  label: string;
  pendingCount: number;
  nextHref: string | null;
  nextTitle: string | null;
  openAction: 'neste' | 'innboks';
};

function editorialBucketId(contentType: EditorialQueueContentType): GodkjenningPendingBucketId {
  return contentType === 'oversettelse' ? 'oversettelser' : contentType;
}

function godkjenningTypeForBucket(contentType: EditorialQueueContentType): GodkjenningInboxType {
  switch (contentType) {
    case 'oversettelse':
      return 'oversettelser';
    case 'blogginnlegg':
    case 'om-folkets-meninger':
    case 'debattutkast':
      return 'blogg-redaksjon';
    case 'sak-utkast':
    case 'avstemningsutkast':
      return 'saker-avstemninger';
    case 'sammendrag':
      return 'sammendrag';
    case 'vekkerklokke-rapport':
      return 'vekkerklokke-rapport';
    case 'innspill-forslag':
      return 'innspill-forslag';
    case 'some-utkast':
    case 'nyhetsbrev-utkast':
      return 'publisering';
    default: {
      const unreachable: never = contentType;
      return unreachable;
    }
  }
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
  const [queueItems, ordVsHandlingPending] = await Promise.all([
    fetchEditorialQueueItems({
      includeExpiredBlog: false,
      includeAvvistBlog: false,
      approvalQueueOnly: true,
    }),
    countOrdVsHandlingPendingReview().catch(() => 0),
  ]);

  return { queueItems, ordVsHandlingPending };
}

/** Teller og fordeler utkast kun fra samlet kø (ingen dobbeltelling mot innboks-panel). */
function computeGodkjenningPendingBuckets(data: GodkjenningPendingData): GodkjenningPendingBucket[] {
  const pendingQueue = data.queueItems.filter((item) => editorialQueueItemNeedsOwnerApproval(item));

  const editorialBuckets: GodkjenningPendingBucket[] = EDITORIAL_QUEUE_CONTENT_TYPES.map(
    (contentType) => {
      const ofType = pendingQueue.filter((row) => row.contentType === contentType);
      const next = pickNextQueueItem(ofType);
      const inboxType = godkjenningTypeForBucket(contentType);
      return {
        bucketId: editorialBucketId(contentType),
        label: EDITORIAL_CONTENT_TYPE_LABELS[contentType],
        pendingCount: ofType.length,
        nextHref:
          next != null
            ? next.reviewHref
            : ofType.length > 0
              ? godkjenningHref(inboxType)
              : null,
        nextTitle: next?.title ?? null,
        openAction: 'neste' as const,
      };
    },
  );

  const ordCount = data.ordVsHandlingPending;
  const ordBucket: GodkjenningPendingBucket = {
    bucketId: 'ord-vs-handling',
    label: 'Ord vs. handling',
    pendingCount: ordCount,
    nextHref: ordCount > 0 ? adminHubRoutes.innhold.ordVsHandling : null,
    nextTitle: null,
    openAction: 'innboks',
  };

  return [...editorialBuckets, ordBucket];
}

/** Samme tall som Utkastkø-merket i sidemenyen. */
export async function countGodkjenningPending(): Promise<number> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return 0;
  }

  try {
    const data = await loadGodkjenningPendingData();
    const queuePending = countPendingEditorialQueueItems(data.queueItems);
    return queuePending + data.ordVsHandlingPending;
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
    const totalPending = countPendingEditorialQueueItems(data.queueItems) + data.ordVsHandlingPending;
    return { status: 'ready', items, totalPending };
  } catch (error) {
    console.error('[godkjenning] pending breakdown failed', error);
    return { status: 'unavailable', items: [], totalPending: 0 };
  }
}
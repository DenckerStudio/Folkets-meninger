import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import {
  EDITORIAL_CONTENT_TYPE_LABELS,
  EDITORIAL_QUEUE_CONTENT_TYPES,
  type EditorialQueueContentType,
  type EditorialQueueItem,
} from '@/lib/admin/redaksjonspult/types';
import type { AdminOversiktDraftTypeSummary } from '@/lib/admin/oversikt/types';

const PENDING_STATUSES = new Set<EditorialQueueItem['status']>([
  'til_vurdering',
  'ny',
  'utkast',
  'flagget',
]);

function isPending(item: EditorialQueueItem): boolean {
  return PENDING_STATUSES.has(item.status);
}

function pickNext(items: EditorialQueueItem[]): EditorialQueueItem | null {
  if (items.length === 0) return null;
  return [...items].sort((a, b) => b.priority - a.priority || b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
}

export async function loadAdminOversiktDraftSummaries(): Promise<{
  status: 'ready' | 'unavailable';
  items: AdminOversiktDraftTypeSummary[];
  totalPending: number;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 'unavailable', items: [], totalPending: 0 };
  }

  try {
    const queue = await fetchEditorialQueueItems({
      includeExpiredBlog: false,
      includeAvvistBlog: false,
    });
    const pending = queue.filter(isPending);

    const items: AdminOversiktDraftTypeSummary[] = EDITORIAL_QUEUE_CONTENT_TYPES.map(
      (contentType: EditorialQueueContentType) => {
        const ofType = pending.filter((row) => row.contentType === contentType);
        const next = pickNext(ofType);
        return {
          contentType,
          label: EDITORIAL_CONTENT_TYPE_LABELS[contentType],
          pendingCount: ofType.length,
          nextHref: next?.reviewHref ?? null,
          nextTitle: next?.title ?? null,
        };
      },
    );

    return {
      status: 'ready',
      items,
      totalPending: pending.length,
    };
  } catch {
    return { status: 'unavailable', items: [], totalPending: 0 };
  }
}
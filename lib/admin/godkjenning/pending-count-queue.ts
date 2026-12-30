import { editorialQueueItemNeedsOwnerApproval } from '@/lib/admin/godkjenning/queue-approval';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

/** @deprecated Bruk editorialQueueItemNeedsOwnerApproval. */
export function isEditorialQueueItemPending(status: string): boolean {
  return status !== 'utløpt' && status !== 'avvist';
}

/** Teller utkast som trenger eiers godkjenning nå (samme regler som meny-tallet). */
export function countPendingEditorialQueueItems(items: EditorialQueueItem[]): number {
  return items.filter((item) => editorialQueueItemNeedsOwnerApproval(item)).length;
}
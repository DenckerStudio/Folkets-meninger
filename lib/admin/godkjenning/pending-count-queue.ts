import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

export function isEditorialQueueItemPending(status: string): boolean {
  return status !== 'utløpt' && status !== 'avvist';
}

/** Teller utkast som vises i samlet kø (samme regler som meny-tallet). */
export function countPendingEditorialQueueItems(items: EditorialQueueItem[]): number {
  return items.filter((item) => isEditorialQueueItemPending(item.status)).length;
}
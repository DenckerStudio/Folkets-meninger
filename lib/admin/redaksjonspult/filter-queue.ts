import type { EditorialQueueContentType, EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

export type EditorialQueueFilters = {
  types: EditorialQueueContentType[] | null;
  statuses: string[] | null;
  search: string;
};

export function filterEditorialQueueItems(
  items: EditorialQueueItem[],
  filters: EditorialQueueFilters,
): EditorialQueueItem[] {
  const q = filters.search.trim().toLowerCase();
  const typeSet =
    filters.types && filters.types.length > 0 ? new Set(filters.types) : null;
  const statusSet =
    filters.statuses && filters.statuses.length > 0 ? new Set(filters.statuses) : null;

  return items.filter((item) => {
    if (typeSet && !typeSet.has(item.contentType)) return false;
    if (statusSet && !statusSet.has(item.status)) return false;
    if (!q) return true;
    const haystack = `${item.title} ${item.ingress ?? ''} ${item.hint ?? ''}`.toLowerCase();
    return haystack.includes(q);
  });
}

/** Høyere prioritet og nyere oppdatering først. */
export function sortEditorialQueueItems(items: EditorialQueueItem[]): EditorialQueueItem[] {
  return [...items].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
  });
}

export function mergeFilterAndSort(
  items: EditorialQueueItem[],
  filters: EditorialQueueFilters,
): EditorialQueueItem[] {
  return sortEditorialQueueItems(filterEditorialQueueItems(items, filters));
}
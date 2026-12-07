/** Same page size as Utforsk «Vis flere saker». */
export const DASHBOARD_LIST_PAGE_SIZE = 24;

export function sliceVisibleList<T>(items: T[], visibleCount: number): T[] {
  const safeCount = Math.max(0, Math.floor(visibleCount));
  return items.slice(0, safeCount);
}

export function countRemainingVisibleItems(totalCount: number, visibleCount: number): number {
  return Math.max(0, totalCount - visibleCount);
}

export function hasMoreListItems(totalCount: number, visibleCount: number): boolean {
  return countRemainingVisibleItems(totalCount, visibleCount) > 0;
}

export function nextVisibleListCount(
  currentVisible: number,
  totalCount: number,
  pageSize = DASHBOARD_LIST_PAGE_SIZE,
): number {
  const remaining = countRemainingVisibleItems(totalCount, currentVisible);
  if (remaining <= 0) return currentVisible;
  return currentVisible + Math.min(pageSize, remaining);
}
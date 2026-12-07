'use client';

import { countRemainingVisibleItems } from '@/lib/ui/dashboard-list-pagination';

type VisFlereListFooterProps = {
  visibleCount: number;
  totalCount: number;
  pageSize: number;
  noun: string;
  loadMoreLabel: string;
  onLoadMore: () => void;
};

export function VisFlereListFooter({
  visibleCount,
  totalCount,
  pageSize,
  noun,
  loadMoreLabel,
  onLoadMore,
}: VisFlereListFooterProps) {
  const hasMore = totalCount > visibleCount;
  const remaining = countRemainingVisibleItems(totalCount, visibleCount);

  if (totalCount === 0) return null;

  if (!hasMore) {
    if (totalCount <= pageSize) return null;
    return (
      <p className="border-t border-border pt-4 text-center text-sm text-muted-foreground">
        Alle {totalCount} {noun} er lastet inn.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2 border-t border-border pt-6">
      <p className="text-sm text-muted-foreground">
        Viser {visibleCount} av {totalCount} {noun}
      </p>
      <button
        type="button"
        onClick={onLoadMore}
        className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
      >
        {loadMoreLabel}
        {remaining > 0 && remaining <= pageSize
          ? ` (${remaining} til)`
          : remaining > pageSize
            ? ` (${pageSize} til)`
            : ''}
      </button>
    </div>
  );
}
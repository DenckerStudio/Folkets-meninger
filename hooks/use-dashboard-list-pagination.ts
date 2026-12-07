'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DASHBOARD_LIST_PAGE_SIZE,
  nextVisibleListCount,
  sliceVisibleList,
} from '@/lib/ui/dashboard-list-pagination';

type UseDashboardListPaginationOptions = {
  filterKey: string;
  pageSize?: number;
};

export function useDashboardListPagination<T>(items: T[], options: UseDashboardListPaginationOptions) {
  const pageSize = options.pageSize ?? DASHBOARD_LIST_PAGE_SIZE;
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const focusIndexRef = useRef<number | null>(null);

  const [prevFilterKey, setPrevFilterKey] = useState(options.filterKey);
  if (prevFilterKey !== options.filterKey) {
    setPrevFilterKey(options.filterKey);
    setVisibleCount(pageSize);
  }

  useEffect(() => {
    focusIndexRef.current = null;
  }, [options.filterKey]);

  const visibleItems = sliceVisibleList(items, visibleCount);
  const hasMore = items.length > visibleItems.length;

  const loadMore = useCallback(() => {
    focusIndexRef.current = visibleItems.length;
    setVisibleCount((count) => nextVisibleListCount(count, items.length, pageSize));
  }, [items.length, pageSize, visibleItems.length]);

  useEffect(() => {
    const focusIndex = focusIndexRef.current;
    if (focusIndex === null) return;
    focusIndexRef.current = null;
    const container = listContainerRef.current;
    if (!container) return;
    requestAnimationFrame(() => {
      const rows = container.querySelectorAll<HTMLElement>('[data-dashboard-list-item]');
      const target = rows[focusIndex];
      if (!target) return;
      const focusable = target.querySelector<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable) {
        focusable.focus({ preventScroll: false });
        return;
      }
      if (!target.hasAttribute('tabindex')) {
        target.tabIndex = -1;
      }
      target.focus({ preventScroll: false });
    });
  }, [visibleCount]);

  return {
    listContainerRef,
    visibleItems,
    visibleCount,
    hasMore,
    loadMore,
    pageSize,
    totalCount: items.length,
  };
}
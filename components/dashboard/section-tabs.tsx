import { cn } from '@/lib/utils';

/**
 * Shared public section-navigation style, extracted from the case detail page.
 * Use anchors for route/section navigation and a proper tablist for panels;
 * callers retain their selection, keyboard and sticky-position semantics.
 */
export const sectionTabsSurfaceClassName =
  'border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85';

export const sectionTabsRowClassName =
  'flex gap-4 overflow-x-auto scrollbar-thin sm:gap-6';

export function sectionTabTriggerClassName(active: boolean): string {
  return cn(
    'relative inline-flex min-h-11 shrink-0 items-center border-b-2 px-0.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors hover:text-brand',
    active ? 'border-brand text-brand' : 'border-transparent text-muted-foreground',
  );
}

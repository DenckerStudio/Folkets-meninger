'use client';

import { ChevronDown } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { VisFlereListFooter } from '@/components/dashboard/vis-flere-list-footer';
import { PollCard } from '@/components/polls/poll-card';
import { useDashboardListPagination } from '@/hooks/use-dashboard-list-pagination';
import type { PollRecord, PollTotals } from '@/lib/polls/types';
import { WebAnimatedGroup } from '@/components/motion/web/web-animated-group';
import { cn } from '@/lib/utils';

export type AvstemningPollCardItem = {
  poll: PollRecord;
  totals: PollTotals;
  hasVoted: boolean;
};

type AvstemningerSectionsProps = {
  open: AvstemningPollCardItem[];
  actions: AvstemningPollCardItem[];
  closed: AvstemningPollCardItem[];
};

const SECTION_HEADING_CLASS = 'text-base font-semibold text-foreground';

function PollCardGrid({ items }: { items: AvstemningPollCardItem[] }) {
  return (
    <WebAnimatedGroup as="div" asChild="div" preset="slide" className="grid gap-3">
      {items.map((item) => (
        <div key={item.poll.id} data-dashboard-list-item>
          <PollCard poll={item.poll} totals={item.totals} hasVoted={item.hasVoted} />
        </div>
      ))}
    </WebAnimatedGroup>
  );
}

function AvstemningClosedSection({ items }: { items: AvstemningPollCardItem[] }) {
  const {
    listContainerRef,
    visibleItems,
    visibleCount,
    loadMore,
    pageSize,
    totalCount,
  } = useDashboardListPagination(items, { filterKey: `closed-${items.length}` });

  return (
    <details className="group rounded-2xl border border-border bg-card shadow-sm">
      <summary
        className={cn(
          'flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 sm:px-5',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-card',
          '[&::-webkit-details-marker]:hidden',
        )}
      >
        <span className={SECTION_HEADING_CLASS}>Avsluttet ({items.length})</span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="border-t border-border px-4 pb-5 pt-4 sm:px-5">
        <div ref={listContainerRef}>
          <PollCardGrid items={visibleItems} />
        </div>
        <VisFlereListFooter
          visibleCount={visibleCount}
          totalCount={totalCount}
          pageSize={pageSize}
          noun="avstemninger"
          loadMoreLabel="Vis flere avstemninger"
          onLoadMore={loadMore}
        />
      </div>
    </details>
  );
}

export function AvstemningerSections({ open, actions, closed }: AvstemningerSectionsProps) {
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <section aria-labelledby="avstemninger-apne-na-heading">
        <h2 id="avstemninger-apne-na-heading" className={cn(SECTION_HEADING_CLASS, 'mb-3 sm:mb-4')}>
          Åpne nå <span className="ml-1 font-normal text-muted-foreground">{open.length}</span>
        </h2>
        {open.length === 0 ? (
          <EmptyState
            compact
            title="Ingen åpne avstemninger akkurat nå"
            description="Nye avstemninger vises her når de åpner."
          />
        ) : (
          <PollCardGrid items={open} />
        )}
      </section>

      {actions.length > 0 ? (
        <section aria-labelledby="avstemninger-aksjoner-heading">
          <h2 id="avstemninger-aksjoner-heading" className={cn(SECTION_HEADING_CLASS, 'mb-3 sm:mb-4')}>
            Aksjoner <span className="ml-1 font-normal text-muted-foreground">{actions.length}</span>
          </h2>
          <PollCardGrid items={actions} />
        </section>
      ) : null}

      {closed.length > 0 ? <AvstemningClosedSection items={closed} /> : null}
    </div>
  );
}
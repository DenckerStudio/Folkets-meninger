'use client';

import { useMemo } from 'react';
import {
  REDDIT_LEARNING_STAT_DIMENSIONS,
  type RedditLearningStatDimension,
  type RedditLearningStatRow,
  type RedditLearningStatsResponse,
} from '@/lib/reddit-signals/cluster-types';
import { REDDIT_LEARNING_DIMENSION_LABELS } from '@/lib/reddit-signals/cluster-labels';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';

function formatPercent(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return '—';
  return `${(rate * 100).toLocaleString('nb-NO', { maximumFractionDigits: 1 })} %`;
}

function groupByDimension(
  rows: RedditLearningStatRow[],
): Record<RedditLearningStatDimension, RedditLearningStatRow[]> {
  const out = {
    subreddit: [],
    topic: [],
    link_domain: [],
  } as Record<RedditLearningStatDimension, RedditLearningStatRow[]>;
  for (const row of rows) {
    out[row.dimension].push(row);
  }
  for (const dim of REDDIT_LEARNING_STAT_DIMENSIONS) {
    out[dim].sort((a, b) => b.total - a.total);
  }
  return out;
}

function DimensionTable({
  dimension,
  rows,
}: {
  dimension: RedditLearningStatDimension;
  rows: RedditLearningStatRow[];
}) {
  const title = REDDIT_LEARNING_DIMENSION_LABELS[dimension];
  return (
    <section aria-labelledby={`learning-stats-${dimension}`} className="space-y-0">
      <h3 id={`learning-stats-${dimension}`} className="px-1 text-sm font-semibold text-foreground">
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="px-1 py-2 text-xs text-muted-foreground">
          Ingen grupper med minst 5 signaler for {title.toLowerCase()}.
        </p>
      ) : (
        <AdminResponsiveDataTable
          data-testid={`admin-reddit-learning-${dimension}`}
          rows={rows}
          getRowKey={(row) => `${dimension}-${row.groupKey}`}
          columns={[
            {
              id: 'group',
              header: title,
              mobileLabel: title,
              cell: (row) => <span className="font-medium">{row.groupKey}</span>,
            },
            {
              id: 'total',
              header: 'Antall (n)',
              mobileLabel: 'Antall (n)',
              className: 'tabular-nums',
              cell: (row) => row.total.toLocaleString('nb-NO'),
            },
            {
              id: 'rate',
              header: 'Brukt-rate',
              mobileLabel: 'Brukt-rate',
              className: 'tabular-nums font-medium text-brand',
              cell: (row) => formatPercent(row.bruktRate),
            },
            {
              id: 'brukt',
              header: 'Brukt',
              mobileLabel: 'Brukt',
              className: 'tabular-nums',
              cell: (row) => row.brukt.toLocaleString('nb-NO'),
            },
            {
              id: 'ignorert',
              header: 'Ignorert',
              mobileLabel: 'Ignorert',
              className: 'tabular-nums',
              cell: (row) => (row.ignorert + row.autoIgnorert).toLocaleString('nb-NO'),
            },
            {
              id: 'relevance',
              header: 'Snitt relevans',
              mobileLabel: 'Snitt relevans',
              className: 'tabular-nums',
              cell: (row) =>
                row.avgAiRelevance === null ? '—' : row.avgAiRelevance.toLocaleString('nb-NO'),
            },
          ]}
        />
      )}
    </section>
  );
}

export function RedditLearningStatsPanel({ data }: { data: RedditLearningStatsResponse }) {
  const grouped = useMemo(() => groupByDimension(data.rows), [data.rows]);

  if (data.loadError) {
    return (
      <section
        className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4"
        aria-labelledby="reddit-learning-stats-heading"
      >
        <h2 id="reddit-learning-stats-heading" className="text-sm font-semibold text-foreground">
          Brukt-rate (n ≥ 5)
        </h2>
        <p className="mt-2 text-sm text-foreground" role="alert">
          {data.loadErrorMessage ?? 'Kunne ikke hente statistikk akkurat nå.'}
        </p>
      </section>
    );
  }

  if (data.viewMissing) {
    return (
      <section
        className="rounded-xl border border-dashed border-border bg-muted/20 p-4"
        aria-labelledby="reddit-learning-stats-heading"
      >
        <h2 id="reddit-learning-stats-heading" className="text-sm font-semibold text-foreground">
          Brukt-rate (n ≥ 5)
        </h2>
        <p className="mt-2 text-sm text-muted-foreground" role="status">
          {data.viewMissingMessage ?? 'Statistikk er ikke tilgjengelig ennå.'}
        </p>
      </section>
    );
  }

  return (
    <section
      className="rounded-xl border border-border bg-card p-4 space-y-6"
      aria-labelledby="reddit-learning-stats-heading"
    >
      <div>
        <h2 id="reddit-learning-stats-heading" className="text-sm font-semibold text-foreground">
          Brukt-rate (n ≥ 5)
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Andel signaler markert som brukt, inkludert kobling via research-tema. Kun grupper med minst
          fem signaler vises.
        </p>
      </div>
      <div className="grid gap-8 xl:grid-cols-1">
        {REDDIT_LEARNING_STAT_DIMENSIONS.map((dimension) => (
          <DimensionTable key={dimension} dimension={dimension} rows={grouped[dimension]} />
        ))}
      </div>
    </section>
  );
}
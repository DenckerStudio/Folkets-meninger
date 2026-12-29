'use client';

/**
 * Insight Cards — 21st.dev (@arihantcodes_1f7b8c4d/insight-cards)
 * @see https://21st.dev/@arihantcodes_1f7b8c4d/components/insight-cards
 * @license Apache-2.0 — Spectrum UI (see stat-cards/LICENSE in 21st archive)
 */
import type { ReactNode } from 'react';
import { Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ResearchInsightCard = {
  id: string;
  label: string;
  value: ReactNode;
  change?: number;
  spark?: number[];
  note?: string;
};

export type ResearchInsightStatCardsProps = {
  insights: ResearchInsightCard[];
  variant?: 'grid' | 'row';
  className?: string;
};

function insightGridColumnsClass(count: number): string {
  const n = Math.max(1, Math.min(count, 6));
  switch (n) {
    case 1:
      return 'grid-cols-1 sm:grid-cols-1 lg:grid-cols-1';
    case 2:
      return 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-2';
    case 3:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-3';
    case 4:
      return 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4';
    case 5:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
    default:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6';
  }
}

export function ResearchInsightStatCards({
  insights,
  variant = 'grid',
  className,
}: ResearchInsightStatCardsProps) {
  return (
    <div
      data-testid="research-insight-stat-cards"
      className={cn(
        'w-full gap-2.5',
        variant === 'grid'
          ? cn('grid gap-2.5', insightGridColumnsClass(insights.length))
          : 'flex flex-col',
        className,
      )}
    >
      {insights.map((insight) => {
        const positive = (insight.change ?? 0) >= 0;
        return (
          <div
            key={insight.id}
            className="flex min-h-full min-w-0 flex-col rounded-xl border border-border bg-card p-3 transition-[border-color] duration-150 hover:border-border/80 motion-reduce:transition-none"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p
                  data-testid="research-insight-stat-label"
                  className="text-[11.5px] font-medium leading-snug text-muted-foreground"
                >
                  {insight.label}
                </p>
                <p className="mt-1 font-mono text-lg font-medium tabular-nums tracking-tight text-foreground">
                  {insight.value}
                </p>
              </div>
              {insight.spark && insight.spark.length > 0 ? (
                <span aria-hidden className="flex h-8 items-end gap-0.5">
                  {insight.spark.map((point, index) => (
                    <span
                      key={index}
                      className={cn(
                        'w-[3px] origin-bottom rounded-sm',
                        index === insight.spark!.length - 1
                          ? 'bg-brand'
                          : 'bg-muted-foreground/25',
                      )}
                      style={{
                        height: `${Math.max(12, Math.min(100, point))}%`,
                      }}
                    />
                  ))}
                </span>
              ) : null}
            </div>

            {insight.change !== undefined ? (
              <p
                className={cn(
                  'mt-1.5 flex items-center gap-1 font-mono text-[10.5px] tabular-nums',
                  positive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-destructive/90',
                )}
              >
                {positive ? (
                  <TrendingUp className="size-3" aria-hidden />
                ) : (
                  <TrendingDown className="size-3" aria-hidden />
                )}
                {positive ? '+' : ''}
                {insight.change}%
              </p>
            ) : null}

            {insight.note ? (
              <p className="mt-2 flex items-start gap-1.5 border-t border-border/60 pt-2 text-[11.5px] leading-snug text-muted-foreground">
                <Sparkles className="mt-0.5 size-3 shrink-0 opacity-70" aria-hidden />
                {insight.note}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
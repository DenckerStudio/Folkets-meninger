'use client';

/**
 * Insight Cards (21st.dev / Spectrum UI)
 * https://21st.dev/@arihantcodes_1f7b8c4d/components/insight-cards
 * Lisens: Apache-2.0 — components/admin/animated/licenses/LICENSE-stat-cards
 */
import { Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

const KEYFRAMES = `
@keyframes admin-insight-grow { from { opacity: 0.55; transform: scaleY(0.35) } to { opacity: 1; transform: none } }
`;

export interface AdminInsight {
  id: string;
  label: string;
  value: string;
  change?: number;
  spark?: number[];
  note?: string;
}

export type AdminInsightCardsVariant = 'grid' | 'row';

export interface AdminInsightCardsProps {
  insights: AdminInsight[];
  variant?: AdminInsightCardsVariant;
  className?: string;
}

export function AdminInsightCards({
  insights,
  variant = 'grid',
  className,
}: AdminInsightCardsProps) {
  return (
    <div
      className={cn(
        'w-full gap-2.5',
        variant === 'grid' ? 'grid sm:grid-cols-2' : 'flex flex-col',
        className,
      )}
    >
      <style dangerouslySetInnerHTML={{ __html: KEYFRAMES }} />
      {insights.map((insight) => {
        const positive = (insight.change ?? 0) >= 0;
        return (
          <div
            key={insight.id}
            className="rounded-xl border border-border bg-card p-3.5 shadow-sm transition-[border-color] duration-150 hover:border-border/80"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-medium text-muted-foreground">
                  {insight.label}
                </p>
                <p className="mt-1 font-mono text-[20px] font-medium tabular-nums tracking-[-0.5px] text-foreground">
                  {insight.value}
                </p>
              </div>
              {insight.spark && insight.spark.length > 0 ? (
                <span aria-hidden className="flex h-8 items-end gap-[2px]">
                  {insight.spark.map((point, index) => (
                    <span
                      key={`${insight.id}-spark-${index}`}
                      className={cn(
                        'w-[3px] origin-bottom rounded-sm motion-safe:animate-[admin-insight-grow_400ms_cubic-bezier(0.23,1,0.32,1)_both] motion-reduce:animate-none',
                        index === insight.spark!.length - 1
                          ? 'bg-foreground/80'
                          : 'bg-muted-foreground/25',
                      )}
                      style={{
                        height: `${Math.max(12, Math.min(100, point))}%`,
                        animationDelay: `${index * 30}ms`,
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
                    : 'text-red-600/90 dark:text-red-400/90',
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
              <p className="mt-2 flex items-start gap-1.5 border-t border-border pt-2 text-[11.5px] leading-[1.5] text-muted-foreground">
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
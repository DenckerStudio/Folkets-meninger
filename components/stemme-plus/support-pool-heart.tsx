'use client';

import { HeartHandshake } from 'lucide-react';
import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';
import {
  formatNokAmount,
  formatSupportPoolPercent,
  visualFillPercent,
} from '@/lib/stemme-plus/support-pool-format';
import {
  formatSupportPoolPeriodStartLabel,
  isBeforeSupportPoolPeriodStart,
} from '@/lib/stemme-plus/support-pool-period';
import { cn } from '@/lib/utils';

const HEART_PATH =
  'M50 88 C50 88 8 62 8 36 C8 22 18 12 32 12 C42 12 48 18 50 24 C52 18 58 12 68 12 C82 12 92 22 92 36 C92 62 50 88 50 88 Z';

type SupportPoolHeartProps = {
  pool: ActiveSupportPool;
  className?: string;
};

export function SupportPoolHeart({ pool, className }: SupportPoolHeartProps) {
  const fillPct = visualFillPercent(pool.percent);
  const fillY = 100 - fillPct;
  const percentLabel = formatSupportPoolPercent(pool.percent);
  const beforePeriodStart = isBeforeSupportPoolPeriodStart(pool.period_start);
  const periodStartLabel = formatSupportPoolPeriodStartLabel(pool.period_start);
  return (
    <article
      className={cn(
        'rounded-2xl border border-border bg-card px-5 py-6 text-center shadow-sm',
        className,
      )}
      aria-labelledby={`support-goal-${pool.goal_id}`}
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand/10 text-brand">
        <HeartHandshake className="h-5 w-5" aria-hidden />
      </div>

      <h2 id={`support-goal-${pool.goal_id}`} className="mt-3 text-base font-semibold text-foreground">
        {pool.title}
      </h2>
      {pool.description ? (
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{pool.description}</p>
      ) : null}

      {beforePeriodStart && periodStartLabel ? (
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Innsamlingen starter{' '}
          <span className="font-medium text-foreground">{periodStartLabel}</span>. Beløp som betales fra
          den datoen teller mot målet.
        </p>
      ) : null}

      <p className="mt-3 text-sm">
        <span className="text-muted-foreground">{formatNokAmount(pool.raised_nok)}</span>
        <span className="mx-1.5 text-muted-foreground">/</span>
        <span className="font-semibold text-foreground">{formatNokAmount(pool.target_amount_nok)}</span>
      </p>

      <div className="relative mx-auto mt-5 w-full max-w-[220px]">
        <svg
          viewBox="0 0 100 100"
          className="h-auto w-full drop-shadow-[0_8px_20px_rgba(0,32,91,0.12)]"
          role="img"
          aria-label={`Fremdrift ${percentLabel}`}
        >
          <defs>
            <clipPath id={`heart-clip-${pool.goal_id}`}>
              <path d={HEART_PATH} />
            </clipPath>
            <pattern
              id={`no-flag-${pool.goal_id}`}
              patternUnits="userSpaceOnUse"
              width="100"
              height="100"
            >
              <rect width="100" height="100" fill="#BA0C2F" />
              <rect x="38" width="24" height="100" fill="#FFFFFF" />
              <rect y="38" width="100" height="24" fill="#FFFFFF" />
              <rect x="42" width="16" height="100" fill="#00205B" />
              <rect y="42" width="100" height="16" fill="#00205B" />
            </pattern>
            <clipPath id={`fill-clip-${pool.goal_id}`}>
              <rect x="0" y={fillY} width="100" height={100} />
            </clipPath>
          </defs>

          <path
            d={HEART_PATH}
            fill="var(--color-muted)"
            stroke="var(--color-border)"
            strokeWidth="2.5"
            className="opacity-95"
          />

          <g clipPath={`url(#heart-clip-${pool.goal_id})`}>
            <g clipPath={`url(#fill-clip-${pool.goal_id})`}>
              <rect width="100" height="100" fill={`url(#no-flag-${pool.goal_id})`} />
              {fillPct > 2 ? (
                <path
                  fill="#BA0C2F"
                  opacity="0.35"
                  d={`M0 ${fillY} Q25 ${fillY - 4} 50 ${fillY} T100 ${fillY} L100 100 L0 100 Z`}
                />
              ) : null}
              {fillPct > 2 ? (
                <path
                  fill="#00205B"
                  opacity="0.2"
                  d={`M0 ${fillY + 2} Q30 ${fillY + 6} 60 ${fillY + 2} T100 ${fillY + 2} L100 100 L0 100 Z`}
                />
              ) : null}
            </g>
          </g>

          <path
            d={HEART_PATH}
            fill="none"
            stroke="var(--color-background)"
            strokeWidth="2.5"
            className="opacity-90"
          />
        </svg>

        <p className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded-md bg-background/85 px-2 py-0.5 text-2xl font-bold text-foreground shadow-sm backdrop-blur-[2px]">
            {percentLabel}
          </span>
        </p>
      </div>

      <p className="mt-4 text-sm text-muted-foreground">
        {pool.percent >= 100 || pool.remaining_nok <= 0 ? (
          <span className="font-semibold text-foreground">Målet er nådd!</span>
        ) : (
          <>
            Mangler{' '}
            <span className="font-semibold text-foreground">{formatNokAmount(pool.remaining_nok)}</span>{' '}
            for å nå målet.
          </>
        )}
      </p>
    </article>
  );
}
export const ADMIN_STATS_PERIOD_OPTIONS = [7, 30, 90] as const;

export type AdminStatsPeriodDays = (typeof ADMIN_STATS_PERIOD_OPTIONS)[number];

export type PeriodTrend = {
  current: number;
  previous: number;
  delta: number;
  percentChange: number | null;
};

/** Under dette vises absolutt endring i stedet for prosent (unngår villedende bulk-import-trender). */
export const MIN_PREVIOUS_COUNT_FOR_PERCENT_TREND = 10;

export function isAdminStatsPeriodDays(value: number): value is AdminStatsPeriodDays {
  return (ADMIN_STATS_PERIOD_OPTIONS as readonly number[]).includes(value);
}

/** Tall i nåværende periode vs like lang periode rett før. */
export function computePeriodTrend(current: number, previous: number): PeriodTrend {
  const delta = current - previous;
  let percentChange: number | null = null;
  if (previous > 0) {
    percentChange = Math.round((delta / previous) * 1000) / 10;
  } else if (current > 0) {
    percentChange = null;
  } else {
    percentChange = 0;
  }
  return { current, previous, delta, percentChange };
}

export function formatTrendLabel(trend: PeriodTrend): string {
  if (trend.current === 0 && trend.previous === 0) {
    return 'Uendret mot forrige periode';
  }
  if (trend.previous === 0 && trend.current > 0) {
    return 'Ny aktivitet i perioden';
  }
  if (trend.delta === 0) {
    return 'Uendret mot forrige periode';
  }
  if (trend.previous < MIN_PREVIOUS_COUNT_FOR_PERCENT_TREND) {
    const sign = trend.delta > 0 ? '+' : '';
    return `${sign}${trend.delta.toLocaleString('nb-NO')} mot forrige periode`;
  }
  if (trend.percentChange === null) {
    const sign = trend.delta > 0 ? '+' : '';
    return `${sign}${trend.delta.toLocaleString('nb-NO')} mot forrige periode`;
  }
  const sign = trend.percentChange > 0 ? '+' : '';
  return `${sign}${trend.percentChange.toLocaleString('nb-NO')} % mot forrige periode`;
}

export type TimeBucketGranularity = 'day' | 'week';

export function resolveSeriesGranularity(periodDays: AdminStatsPeriodDays): TimeBucketGranularity {
  return periodDays === 90 ? 'week' : 'day';
}

export type TimeBucketSpec = {
  start: Date;
  end: Date;
  key: string;
  label: string;
};

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

const NB_DAY = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const NB_WEEK = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function buildTimeBuckets(
  periodDays: AdminStatsPeriodDays,
  now: Date = new Date(),
): TimeBucketSpec[] {
  const granularity = resolveSeriesGranularity(periodDays);
  const endExclusive = startOfUtcDay(addUtcDays(now, 1));
  const start = addUtcDays(endExclusive, -periodDays);

  if (granularity === 'day') {
    const buckets: TimeBucketSpec[] = [];
    let cursor = start;
    while (cursor < endExclusive) {
      const next = addUtcDays(cursor, 1);
      buckets.push({
        start: cursor,
        end: next,
        key: cursor.toISOString().slice(0, 10),
        label: NB_DAY.format(cursor),
      });
      cursor = next;
    }
    return buckets;
  }

  const buckets: TimeBucketSpec[] = [];
  let cursor = start;
  while (cursor < endExclusive) {
    const next = addUtcDays(cursor, 7);
    const clampedEnd = next > endExclusive ? endExclusive : next;
    buckets.push({
      start: cursor,
      end: clampedEnd,
      key: `${cursor.toISOString().slice(0, 10)}_w`,
      label: NB_WEEK.format(cursor),
    });
    cursor = next;
  }
  return buckets;
}

export function periodWindowBounds(
  periodDays: AdminStatsPeriodDays,
  now: Date = new Date(),
): { currentFrom: Date; currentTo: Date; previousFrom: Date; previousTo: Date } {
  const currentTo = now;
  const currentFrom = new Date(now.getTime() - periodDays * 24 * 60 * 60 * 1000);
  const previousTo = currentFrom;
  const previousFrom = new Date(previousTo.getTime() - periodDays * 24 * 60 * 60 * 1000);
  return { currentFrom, currentTo, previousFrom, previousTo };
}
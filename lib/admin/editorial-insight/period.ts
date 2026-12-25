export const EDITORIAL_INSIGHT_PERIOD_OPTIONS = [7, 30] as const;

export type EditorialInsightPeriodDays = (typeof EDITORIAL_INSIGHT_PERIOD_OPTIONS)[number];

export function parseEditorialInsightPeriodDays(
  raw: string | null | undefined,
): EditorialInsightPeriodDays {
  const n = Number(raw);
  if (n === 7) return 7;
  return 30;
}

export function isEditorialInsightPeriodDays(
  value: number,
): value is EditorialInsightPeriodDays {
  return (EDITORIAL_INSIGHT_PERIOD_OPTIONS as readonly number[]).includes(value);
}
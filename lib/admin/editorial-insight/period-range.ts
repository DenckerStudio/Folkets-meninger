import { formatDate } from '@/lib/format/date';

/** Slutt på innsikt-vindu (i dag, Oslo) og start `periodDays` tilbake. */
export function formatInsightPeriodRange(periodDays: number, now = new Date()): {
  startIso: string;
  endIso: string;
  labelNb: string;
} {
  const end = new Date(now);
  const start = new Date(now.getTime() - periodDays * 86_400_000);
  const startIso = start.toISOString();
  const endIso = end.toISOString();
  const labelNb = `${formatDate(startIso, { dateStyle: 'medium' })}–${formatDate(endIso, { dateStyle: 'medium' })}`;
  return { startIso, endIso, labelNb };
}
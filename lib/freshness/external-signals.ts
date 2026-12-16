import type { TopicExternalSignalKind } from '@/lib/polls/threshold/external-signals/types';

export const DEFAULT_FRESHNESS_EXTERNAL_SIGNAL_KINDS = [
  'regjeringen_horing',
  'stortinget_kalender',
] as const satisfies readonly TopicExternalSignalKind[];

export type FreshnessExternalSignalKind = (typeof DEFAULT_FRESHNESS_EXTERNAL_SIGNAL_KINDS)[number];

export function isFreshnessExternalSignalKind(
  kind: string,
  allowedKinds: readonly string[],
): boolean {
  return allowedKinds.includes(kind);
}

export function collectExternalSignalActivityDates(
  rows: Array<{ kind: string; published_at?: string | null; deadline_at?: string | null }>,
  allowedKinds: readonly string[],
): string[] {
  const dates: string[] = [];
  for (const row of rows) {
    if (!isFreshnessExternalSignalKind(row.kind, allowedKinds)) continue;
    if (typeof row.published_at === 'string') dates.push(row.published_at);
    if (typeof row.deadline_at === 'string') dates.push(row.deadline_at);
  }
  return dates;
}

export function collectExternalSignalPublishedDates(
  rows: Array<{ kind: string; published_at?: string | null }>,
  allowedKinds: readonly string[],
): string[] {
  const dates: string[] = [];
  for (const row of rows) {
    if (!isFreshnessExternalSignalKind(row.kind, allowedKinds)) continue;
    if (typeof row.published_at === 'string') dates.push(row.published_at);
  }
  return dates;
}
import type { TopicExternalSignalRow } from '@/lib/polls/threshold/external-signals/types';

export function signalAppliesToIssue(row: TopicExternalSignalRow, issueId: string): boolean {
  const ids = row.related_issue_ids;
  if (!ids || ids.length === 0) return false;
  return ids.includes(issueId);
}

export function publishedInBreadthWindow(
  publishedAt: string,
  nowMs: number,
  breadthWindowDays: number,
): boolean {
  const start = nowMs - breadthWindowDays * 86_400_000;
  const t = new Date(publishedAt).getTime();
  return Number.isFinite(t) && t >= start && t <= nowMs;
}

export function deriveExternalThresholdBonuses(
  rows: TopicExternalSignalRow[],
  issueId: string,
  nowMs: number,
): { openHearing: boolean; stortingetCalendarLinked: boolean } {
  let openHearing = false;
  let stortingetCalendarLinked = false;

  for (const row of rows) {
    if (!signalAppliesToIssue(row, issueId)) continue;
    if (row.kind === 'regjeringen_horing') {
      if (row.deadline_at) {
        const deadlineMs = new Date(row.deadline_at).getTime();
        if (Number.isFinite(deadlineMs) && deadlineMs > nowMs) {
          openHearing = true;
        }
      }
    }
    if (row.kind === 'stortinget_kalender') {
      stortingetCalendarLinked = true;
    }
  }

  return { openHearing, stortingetCalendarLinked };
}

export function externalSignalsInBreadthWindow(
  rows: TopicExternalSignalRow[],
  issueId: string,
  nowMs: number,
  breadthWindowDays: number,
): TopicExternalSignalRow[] {
  return rows.filter(
    (row) =>
      signalAppliesToIssue(row, issueId) &&
      publishedInBreadthWindow(row.published_at, nowMs, breadthWindowDays),
  );
}
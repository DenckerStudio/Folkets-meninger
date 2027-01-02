import { POLL_FYLKE_MIN_VOTES, countyName } from '@/lib/polls/norway-counties';
import type { PollFylkeTotals, PollTotals } from '@/lib/polls/types';

export type PublicCountyChartRow = { code: string; name: string; totals: PollTotals };

function validCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Server-side projection: only already disclosure-authorized rows reach the client
 * chart. Never transmit suppressed county counts, a vote receipt, or individual location. */
export function publicCountyChartRows(rows: readonly PollFylkeTotals[], hiddenUntilVote: boolean): PublicCountyChartRow[] {
  if (hiddenUntilVote) return [];
  return rows.flatMap(row => {
    const name = countyName(row.code);
    if (!name || row.name !== name || rows.filter(other => other.code === row.code).length !== 1 || row.hiddenUntilVote || !row.sufficientData || !validCount(row.total) || row.total < POLL_FYLKE_MIN_VOTES ||
      !validCount(row.ja) || !validCount(row.nei) || !validCount(row.blank) ||
      row.ja + row.nei + row.blank !== row.total) return [];
    return [{ code: row.code, name, totals: { ja: row.ja, nei: row.nei, blank: row.blank, total: row.total } }];
  });
}

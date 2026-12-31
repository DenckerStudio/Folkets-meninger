import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';
import type { PollFylkeTotals } from '@/lib/polls/types';

export const INNSIKT_FYLKE_BELOW_THRESHOLD_LABEL = 'For få stemmer';

export function publicInsightCellValue(count: number | null | undefined): number | null {
  if (count == null || !Number.isFinite(count)) return null;
  if (count < MIN_PUBLIC_AGGREGATE_N) return null;
  return count;
}

export type InnsiktFylkeDisplayRow = {
  code: string;
  name: string;
  sufficientData: boolean;
  ja: number | null;
  nei: number | null;
  blank: number | null;
  belowThresholdLabel: string | null;
};

/** Skjul eksakte tall under personvernterskel i fylkesvisning på innsikt. */
export function mapFylkeTotalsForInnsikt(rows: PollFylkeTotals[]): InnsiktFylkeDisplayRow[] {
  return rows.map((row) => {
    if (publicInsightCellValue(row.total) != null && row.sufficientData &&
        row.ja != null && row.nei != null && row.blank != null) {
      return {
        code: row.code,
        name: row.name,
        sufficientData: true,
        ja: row.ja,
        nei: row.nei,
        blank: row.blank,
        belowThresholdLabel: null,
      };
    }
    return {
      code: row.code,
      name: row.name,
      sufficientData: false,
      ja: null,
      nei: null,
      blank: null,
      belowThresholdLabel: row.total < MIN_PUBLIC_AGGREGATE_N
        ? INNSIKT_FYLKE_BELOW_THRESHOLD_LABEL
        : 'Fordelingen er ikke publisert ennå.',
    };
  });
}
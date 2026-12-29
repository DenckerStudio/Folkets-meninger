import 'server-only';

import type { OppfangetRow } from '@/lib/admin/oppfanget/types';
import { isOppfangetRedditRow } from '@/lib/admin/oppfanget/types';
import { filterOppfangetRowsByFreshnessAsync } from '@/lib/admin/research/opfanget-freshness-filter';
import {
  rankOppfangetRowsByRelevance,
  type OppfangetRelevanceScore,
} from '@/lib/admin/research/relevance-rank';
import type { OppfangetListResponse } from '@/lib/admin/oppfanget/types';

export type OppfangetRowWithScores = OppfangetRow & Partial<OppfangetRelevanceScore>;

export type OppfangetDisplayPipelineOptions = {
  /** Reddit-arkiv (`type=reddit`) viser historikk uten 90-dagers ferskhetsfilter. */
  skipFreshnessFilter?: boolean;
};

/** Felles filter (ferskhet) + relevanssortering for Research og `/api/admin/oppfanget`. */
export async function prepareOppfangetRowsForAdminDisplay(
  rows: OppfangetRow[],
  options: OppfangetDisplayPipelineOptions = {},
): Promise<OppfangetRowWithScores[]> {
  const filtered = options.skipFreshnessFilter
    ? rows
    : await filterOppfangetRowsByFreshnessAsync(rows);
  return rankOppfangetRowsByRelevance(filtered);
}

export async function enrichOppfangetListResponse(
  list: OppfangetListResponse,
  options: OppfangetDisplayPipelineOptions = {},
): Promise<OppfangetListResponse & { rows: OppfangetRowWithScores[] }> {
  const rows = await prepareOppfangetRowsForAdminDisplay(list.rows, options);
  return { ...list, rows };
}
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

/** Felles filter (ferskhet) + relevanssortering for Research og `/api/admin/oppfanget`. */
export async function prepareOppfangetRowsForAdminDisplay(
  rows: OppfangetRow[],
): Promise<OppfangetRowWithScores[]> {
  const filtered = await filterOppfangetRowsByFreshnessAsync(rows);
  return rankOppfangetRowsByRelevance(filtered);
}

export async function enrichOppfangetListResponse(
  list: OppfangetListResponse,
): Promise<OppfangetListResponse & { rows: OppfangetRowWithScores[] }> {
  const rows = await prepareOppfangetRowsForAdminDisplay(list.rows);
  return { ...list, rows };
}
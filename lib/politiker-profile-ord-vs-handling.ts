import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { getAnonSupabase } from '@/lib/supabase';
import type { PolitikerStemmerRow } from '@/lib/politiker-profile-stemmer-model';
import { buildOrdVsHandlingRows } from '@/lib/stortinget-sporsmal/crosslink/words-vs-action';
import {
  loadIssueEmnerContexts,
  loadSporsmalCrosslinkRowsForPolitician,
} from '@/lib/stortinget-sporsmal/crosslink/db-load';
import type { OrdVsHandlingRow } from '@/lib/stortinget-sporsmal/crosslink/types';

export async function loadPolitikerOrdVsHandlingRows(
  politicianId: string,
  stemmerRows: PolitikerStemmerRow[],
  options?: { supabase?: SupabaseClient; limit?: number },
): Promise<OrdVsHandlingRow[]> {
  const supabase = options?.supabase ?? getAnonSupabase();
  const issueIds = [...new Set(stemmerRows.map((row) => row.issueId))];
  if (issueIds.length === 0) return [];

  const [sporsmalRows, issueContexts] = await Promise.all([
    loadSporsmalCrosslinkRowsForPolitician(supabase, politicianId),
    loadIssueEmnerContexts(supabase, issueIds),
  ]);

  const issueTitleById = new Map(stemmerRows.map((row) => [row.issueId, row.sakTitle] as const));

  return buildOrdVsHandlingRows({
    sporsmalRows,
    issueContexts,
    issueTitleById,
    stemmerRows,
    politicianId,
    limit: options?.limit,
  });
}
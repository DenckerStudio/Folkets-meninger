import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import type { SearchLogEntityHint } from '@/lib/search/search-query-sanitize';
import {
  aggregateMatchedSearchEntityRows,
  type MatchedSearchEntityRow,
} from '@/lib/search/search-query-matched-aggregate';

export type { MatchedSearchEntityRow } from '@/lib/search/search-query-matched-aggregate';

export type SearchQueryLogInsert = {
  query: string;
  resultCount: number;
} & SearchLogEntityHint;

export async function insertSearchQueryLog(row: SearchQueryLogInsert): Promise<void> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return;

  const service = getServiceSupabase();
  const { error } = await service.from('search_query_logs').insert({
    query: row.query,
    result_count: row.resultCount,
    matched_kind: row.matchedKind,
    matched_entity_hint: row.matchedEntityHint,
  });

  if (error) {
    console.error('[search-query-log] insert failed', error.code ?? error.message);
  }
}

export type AggregatedSearchQueryRow = {
  query: string;
  count: number;
};

export async function listMatchedSearchEntitiesSince(
  sinceIso: string,
  options: { minCount?: number; limit?: number } = {},
): Promise<MatchedSearchEntityRow[]> {
  const minCount = options.minCount ?? 3;
  const limit = options.limit ?? 10;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('search_query_logs')
    .select('matched_kind, matched_entity_hint')
    .gte('created_at', sinceIso)
    .limit(5000);

  if (error || !Array.isArray(data)) {
    if (error) {
      console.error('[search-query-log] matched entities failed', error.code ?? error.message);
    }
    return [];
  }

  return aggregateMatchedSearchEntityRows(data, minCount).slice(0, limit);
}

export async function listTopSearchQueriesSince(
  sinceIso: string,
  limit = 15,
): Promise<AggregatedSearchQueryRow[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('search_query_logs')
    .select('query')
    .gte('created_at', sinceIso)
    .limit(5000);

  if (error || !Array.isArray(data)) {
    if (error) {
      console.error('[search-query-log] list failed', error.code ?? error.message);
    }
    return [];
  }

  const counts = new Map<string, number>();
  for (const row of data) {
    const query = typeof row.query === 'string' ? row.query.trim() : '';
    if (query.length < 2) continue;
    counts.set(query, (counts.get(query) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([query, count]) => ({ query, count }))
    .sort((a, b) => b.count - a.count || a.query.localeCompare(b.query, 'nb'))
    .slice(0, limit);
}

export async function searchQueryLogsExistSince(sinceIso: string): Promise<boolean> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return false;

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('search_query_logs')
    .select('id')
    .gte('created_at', sinceIso)
    .limit(1);

  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}
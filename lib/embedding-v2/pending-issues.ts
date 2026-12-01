import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_SCAN_ROWS = 250;

/**
 * Distinct issue ids with pending v2 vectors (bounded scan; not a full backlog count).
 */
export async function listPendingEmbeddingV2IssueIds(
  service: SupabaseClient,
  limit = 50,
): Promise<string[]> {
  if (limit <= 0) return [];

  const { data, error } = await service
    .from('document_chunks')
    .select('issue_id')
    .is('embedding_v2', null)
    .eq('embedding_v2_status', 'pending')
    .lt('embedding_v2_attempts', 3)
    .not('issue_id', 'is', null)
    .order('created_at', { ascending: true })
    .limit(Math.max(limit * 5, DEFAULT_SCAN_ROWS));

  if (error) {
    console.warn('[embedding-v2] Kunne ikke liste ventende saker:', error.message);
    return [];
  }

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const row of data ?? []) {
    const issueId = typeof row.issue_id === 'string' ? row.issue_id.trim() : '';
    if (!issueId || seen.has(issueId)) continue;
    seen.add(issueId);
    ids.push(issueId);
    if (ids.length >= limit) break;
  }
  return ids;
}
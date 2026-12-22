import { meilisearchIndexUid, isMeilisearchConfigured, logMissingMeilisearchOnce } from '@/lib/meilisearch/config';
import { meilisearchSearch } from '@/lib/meilisearch/client';
import { meiliHitToPublicHit } from '@/lib/meilisearch/map-documents';
import type { TverrsokPublicHit } from '@/lib/meilisearch/types';

export const TVERRSOK_MAX_QUERY_CHARS = 120;
export const TVERRSOK_MIN_QUERY_CHARS = 2;
export const TVERRSOK_DEFAULT_LIMIT = 12;
export const TVERRSOK_MAX_LIMIT = 24;

export function normalizeTverrsokQuery(raw: string | null | undefined): {
  query: string;
  shouldSearch: boolean;
} {
  const query = (raw ?? '').trim().slice(0, TVERRSOK_MAX_QUERY_CHARS);
  return {
    query,
    shouldSearch: query.length >= TVERRSOK_MIN_QUERY_CHARS,
  };
}

export function parseTverrsokLimit(raw: string | null | undefined): number | null {
  if (raw == null || raw === '') return TVERRSOK_DEFAULT_LIMIT;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1 || n > TVERRSOK_MAX_LIMIT) return null;
  return n;
}

export type TverrsokSearchResult =
  | { ok: true; mode: 'meilisearch'; hits: TverrsokPublicHit[]; processingTimeMs?: number }
  | { ok: true; mode: 'disabled' | 'empty_query'; hits: [] }
  | { ok: false; mode: 'error'; hits: []; error: string };

export async function searchTverrsok(args: {
  query: string;
  limit: number;
}): Promise<TverrsokSearchResult> {
  const { query, limit } = args;
  if (!query.trim()) {
    return { ok: true, mode: 'empty_query', hits: [] };
  }

  if (!isMeilisearchConfigured()) {
    logMissingMeilisearchOnce();
    return { ok: true, mode: 'disabled', hits: [] };
  }

  const indexUid = meilisearchIndexUid();
  const search = await meilisearchSearch(indexUid, { q: query, limit });
  if (!search.ok) {
    return { ok: false, mode: 'error', hits: [], error: search.error };
  }

  const hits: TverrsokPublicHit[] = [];
  for (const hit of search.data.hits ?? []) {
    const mapped = meiliHitToPublicHit(hit);
    if (mapped) hits.push(mapped);
  }

  return {
    ok: true,
    mode: 'meilisearch',
    hits,
    processingTimeMs: search.data.processingTimeMs,
  };
}
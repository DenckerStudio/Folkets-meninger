import { meilisearchMultiSearch, meilisearchSearch, type MeilisearchSearchHit } from '@/lib/meilisearch/client';
import { isMeilisearchConfigured, logMissingMeilisearchOnce, meilisearchIndexUid } from '@/lib/meilisearch/config';
import { TVERRSOK_N8N_INDEX_UIDS, type TverrsokN8nIndexUid, isTverrsokN8nIndexUid } from '@/lib/meilisearch/index-uids';
import { meiliN8nIndexHitToPublicHit } from '@/lib/meilisearch/map-n8n-index-hits';
import { meiliHitToPublicHit } from '@/lib/meilisearch/map-documents';
import type { TverrsokPublicHit } from '@/lib/meilisearch/types';
import type { TverrsokKindFilterId } from '@/lib/search/tverrsok-kind-filter';
import { filterTverrsokHitsByKind } from '@/lib/search/tverrsok-kind-filter';

export const TVERRSOK_MAX_QUERY_CHARS = 120;
export const TVERRSOK_MIN_QUERY_CHARS = 2;
export const TVERRSOK_DEFAULT_LIMIT = 12;
export const TVERRSOK_MAX_LIMIT = 24;

const KIND_TO_N8N_INDEX: Partial<Record<TverrsokKindFilterId, TverrsokN8nIndexUid>> = {
  sak: 'stortinget_issues',
  horing: 'stortinget_hearings',
  politiker_media: 'media_appearances',
  blogg: 'blog_posts',
};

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

function n8nIndexUidsForKindFilter(kindFilter: TverrsokKindFilterId): TverrsokN8nIndexUid[] {
  if (kindFilter === "all") return [...TVERRSOK_N8N_INDEX_UIDS];
  const mapped = KIND_TO_N8N_INDEX[kindFilter];
  return mapped ? [mapped] : [];
}

function rankingScore(hit: MeilisearchSearchHit): number {
  const score = hit._rankingScore;
  return typeof score === 'number' && Number.isFinite(score) ? score : 0;
}

function mapHit(indexUid: TverrsokN8nIndexUid, hit: MeilisearchSearchHit): TverrsokPublicHit | null {
  if (!hit || typeof hit !== 'object') return null;
  return meiliN8nIndexHitToPublicHit(indexUid, hit as Record<string, unknown>);
}

function mergeRankedHits(
  items: Array<{ indexUid: TverrsokN8nIndexUid; hit: MeilisearchSearchHit }>,
  limit: number,
): TverrsokPublicHit[] {
  const sorted = [...items].sort((a, b) => rankingScore(b.hit) - rankingScore(a.hit));
  const out: TverrsokPublicHit[] = [];
  const seen = new Set<string>();

  for (const { indexUid, hit } of sorted) {
    const mapped = mapHit(indexUid, hit);
    if (!mapped || seen.has(mapped.id)) continue;
    seen.add(mapped.id);
    out.push(mapped);
    if (out.length >= limit) break;
  }

  return out;
}

async function searchN8nIndexes(args: {
  query: string;
  limit: number;
  indexUids: TverrsokN8nIndexUid[];
}): Promise<
  | { ok: true; hits: TverrsokPublicHit[]; processingTimeMs?: number }
  | { ok: false; error: string }
> {
  const { query, limit, indexUids } = args;
  if (indexUids.length === 0) {
    return { ok: true, hits: [] };
  }

  const perIndexLimit = Math.min(TVERRSOK_MAX_LIMIT, Math.max(limit, Math.ceil(limit * 1.5)));
  const queries = indexUids.map((indexUid) => ({
    indexUid,
    q: query,
    limit: perIndexLimit,
  }));

  const multi = await meilisearchMultiSearch(queries);
  const collected: Array<{ indexUid: TverrsokN8nIndexUid; hit: MeilisearchSearchHit }> = [];
  let processingTimeMs: number | undefined;

  if (multi.ok && Array.isArray(multi.data.results)) {
    processingTimeMs = multi.data.processingTimeMs;
    for (let i = 0; i < multi.data.results.length; i++) {
      const result = multi.data.results[i];
      const indexUid = isTverrsokN8nIndexUid(String(result.indexUid ?? queries[i]?.indexUid ?? ''))
        ? (String(result.indexUid ?? queries[i]!.indexUid) as TverrsokN8nIndexUid)
        : queries[i]?.indexUid;
      if (!indexUid) continue;
      if (result.message && !(result.hits?.length)) {
        continue;
      }
      for (const hit of result.hits ?? []) {
        collected.push({ indexUid, hit });
      }
    }
  }

  if (collected.length === 0 && (!multi.ok || !multi.data.results?.some((r) => (r.hits?.length ?? 0) > 0))) {
    const settled = await Promise.all(
      indexUids.map(async (indexUid) => {
        const single = await meilisearchSearch(indexUid, { q: query, limit: perIndexLimit });
        return { indexUid, single };
      }),
    );

    let anyOk = false;
    for (const { indexUid, single } of settled) {
      if (!single.ok) continue;
      anyOk = true;
      for (const hit of single.data.hits ?? []) {
        collected.push({ indexUid, hit });
      }
      if (single.data.processingTimeMs != null) {
        processingTimeMs = Math.max(processingTimeMs ?? 0, single.data.processingTimeMs);
      }
    }

    if (!anyOk && !multi.ok) {
      return { ok: false, error: multi.error };
    }
  }

  const hits = mergeRankedHits(collected, limit);
  return { ok: true, hits, processingTimeMs };
}

async function searchLegacyFmTverrsok(args: {
  query: string;
  limit: number;
}): Promise<TverrsokPublicHit[]> {
  const indexUid = meilisearchIndexUid();
  const search = await meilisearchSearch(indexUid, { q: args.query, limit: args.limit });
  if (!search.ok) return [];
  const hits: TverrsokPublicHit[] = [];
  for (const hit of search.data.hits ?? []) {
    const mapped = meiliHitToPublicHit(hit as Record<string, unknown>);
    if (mapped) hits.push(mapped);
  }
  return hits;
}

export async function searchTverrsok(args: {
  query: string;
  limit: number;
  kindFilter?: TverrsokKindFilterId;
}): Promise<TverrsokSearchResult> {
  const { query, limit } = args;
  const kindFilter = args.kindFilter ?? 'all';

  if (!query.trim()) {
    return { ok: true, mode: 'empty_query', hits: [] };
  }

  if (!isMeilisearchConfigured()) {
    logMissingMeilisearchOnce();
    return { ok: true, mode: 'disabled', hits: [] };
  }

  const indexUids = n8nIndexUidsForKindFilter(kindFilter);
  const n8n = await searchN8nIndexes({ query, limit, indexUids });

  if (!n8n.ok) {
    return { ok: false, mode: 'error', hits: [], error: n8n.error };
  }

  let hits = n8n.hits;

  if (hits.length < limit && kindFilter === 'all') {
    const legacy = await searchLegacyFmTverrsok({ query, limit });
    const seen = new Set(hits.map((h) => h.id));
    for (const hit of legacy) {
      if (seen.has(hit.id)) continue;
      hits.push(hit);
      seen.add(hit.id);
      if (hits.length >= limit) break;
    }
  }

  hits = filterTverrsokHitsByKind(hits, kindFilter);

  return {
    ok: true,
    mode: 'meilisearch',
    hits: hits.slice(0, limit),
    processingTimeMs: n8n.processingTimeMs,
  };
}


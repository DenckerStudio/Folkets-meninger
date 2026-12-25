import { normalizeTverrsokQuery } from '@/lib/meilisearch/tverrsok';
import { routes } from '@/lib/routes';
import type { EditorialInsightSearchRow } from '@/lib/admin/editorial-insight/types';

function normalizeKeyword(raw: string): string | null {
  const { query, shouldSearch } = normalizeTverrsokQuery(raw);
  if (!shouldSearch) return null;
  return query.toLocaleLowerCase('nb-NO');
}

function stableSearchId(keyword: string, source: EditorialInsightSearchRow['source']): string {
  return `search:${source}:${encodeURIComponent(keyword)}`;
}

export function parseSearchKeywordFromPathOrUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.includes('://')) {
      const url = new URL(trimmed);
      const q = url.searchParams.get('q');
      return q ? normalizeKeyword(q) : null;
    }
    if (trimmed.startsWith(`${routes.tverrsok}`)) {
      const queryStart = trimmed.indexOf('?');
      if (queryStart === -1) return null;
      const params = new URLSearchParams(trimmed.slice(queryStart + 1));
      const q = params.get('q');
      return q ? normalizeKeyword(q) : null;
    }
    if (trimmed.startsWith('?')) {
      const params = new URLSearchParams(trimmed.slice(1));
      const q = params.get('q');
      return q ? normalizeKeyword(q) : null;
    }
  } catch {
    return null;
  }
  return normalizeKeyword(trimmed);
}

export type RawSearchContribution = {
  keyword: string;
  hits: number;
  source: EditorialInsightSearchRow['source'];
};

export function mergeEditorialInsightSearchKeywords(
  contributions: RawSearchContribution[],
  limit = 20,
): EditorialInsightSearchRow[] {
  const byKeyword = new Map<
    string,
    { keyword: string; hits: number; source: EditorialInsightSearchRow['source'] }
  >();

  for (const row of contributions) {
    const keyword = normalizeKeyword(row.keyword) ?? parseSearchKeywordFromPathOrUrl(row.keyword);
    if (!keyword) continue;
    const hits = Math.max(0, Math.floor(row.hits));
    if (hits <= 0) continue;
    const existing = byKeyword.get(keyword);
    if (!existing || hits > existing.hits) {
      byKeyword.set(keyword, { keyword, hits, source: row.source });
    }
  }

  return [...byKeyword.values()]
    .sort((a, b) => b.hits - a.hits || a.keyword.localeCompare(b.keyword, 'nb'))
    .slice(0, limit)
    .map((row) => ({
      id: stableSearchId(row.keyword, row.source),
      keyword: row.keyword,
      hits: row.hits,
      source: row.source,
    }));
}

export function extractSearchKeywordsFromPathMetrics(
  paths: Array<{ path: string; views: number }>,
  source: EditorialInsightSearchRow['source'],
): RawSearchContribution[] {
  const out: RawSearchContribution[] = [];
  for (const row of paths) {
    if (!row.path.includes(routes.tverrsok) && !row.path.includes('q=')) continue;
    const keyword = parseSearchKeywordFromPathOrUrl(row.path);
    if (!keyword) continue;
    out.push({ keyword, hits: row.views, source });
  }
  return out;
}
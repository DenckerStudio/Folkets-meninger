import {
  classifyInsightContentPath,
  isExcludedInsightPath,
} from '@/lib/admin/editorial-insight/path-filter';
import { normalizeInsightPath } from '@/lib/admin/editorial-insight/page-labels';
import type { EditorialInsightTopPageRow } from '@/lib/admin/editorial-insight/types';

export type RawTopPageContribution = {
  path: string;
  views: number;
  source: 'rybbit' | 'umami' | 'supabase';
};

function stablePageId(path: string): string {
  const normalized = normalizeInsightPath(path);
  return `page:${encodeURIComponent(normalized)}`;
}

export function mergeEditorialInsightTopPages(
  contributions: RawTopPageContribution[],
  limit = 20,
): EditorialInsightTopPageRow[] {
  const byPath = new Map<
    string,
    { path: string; label: string; views: number; sources: Set<RawTopPageContribution['source']> }
  >();

  for (const row of contributions) {
    const path = normalizeInsightPath(row.path);
    if (!path || isExcludedInsightPath(path)) continue;
    if (!classifyInsightContentPath(path)) continue;
    const views = Math.max(0, Math.floor(row.views));
    if (views <= 0) continue;
    const existing = byPath.get(path);
    if (!existing) {
      byPath.set(path, {
        path,
        label: path,
        views,
        sources: new Set([row.source]),
      });
      continue;
    }
    existing.views = Math.max(existing.views, views);
    existing.sources.add(row.source);
  }

  return [...byPath.values()]
    .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path, 'nb'))
    .slice(0, limit)
    .map((row) => ({
      id: stablePageId(row.path),
      path: row.path,
      label: row.label,
      views: row.views,
      sources: [...row.sources],
    }));
}
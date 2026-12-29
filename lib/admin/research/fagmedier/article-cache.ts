import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import {
  FAGMEDIER_N8N_MAX_PAGES,
  FAGMEDIER_N8N_PAGE_SIZE,
  readFagmedierTableId,
  readFagmedierTableName,
} from '@/lib/admin/research/fagmedier/config';
import { fetchN8nDataTableRows } from '@/lib/admin/research/fagmedier/n8n-data-table';
import { parseFagmedierRows } from '@/lib/admin/research/fagmedier/parse-rows';

export type FagmedierArticlesLoadResult = {
  rows: FagmedierArticleRow[];
  tableMissing: boolean;
  pagesFetched: number;
  truncated: boolean;
};

let cachedRows: FagmedierArticleRow[] | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 5 * 60_000;

export function resetFagmedierArticleCacheForTests(): void {
  cachedRows = null;
  cachedAt = 0;
}

export async function loadAllFagmedierArticles(options: {
  forceRefresh?: boolean;
  maxPages?: number;
} = {}): Promise<FagmedierArticlesLoadResult> {
  const now = Date.now();
  if (!options.forceRefresh && cachedRows && now - cachedAt < CACHE_TTL_MS) {
    return {
      rows: cachedRows,
      tableMissing: false,
      pagesFetched: 0,
      truncated: false,
    };
  }

  const fetched = await fetchN8nDataTableRows(readFagmedierTableName(), {
    tableId: readFagmedierTableId(),
    limit: FAGMEDIER_N8N_PAGE_SIZE,
    maxPages: options.maxPages ?? FAGMEDIER_N8N_MAX_PAGES,
    sortBy: 'publisert:desc',
  });
  if (!fetched.ok) {
    return { rows: [], tableMissing: true, pagesFetched: 0, truncated: false };
  }
  const rows = parseFagmedierRows(fetched.rows);
  cachedRows = rows;
  cachedAt = now;
  return {
    rows,
    tableMissing: false,
    pagesFetched: fetched.pagesFetched,
    truncated: fetched.truncated,
  };
}
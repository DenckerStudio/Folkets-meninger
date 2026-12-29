import {
  readFagmedierStatusTableId,
  readFagmedierTableId,
} from '@/lib/admin/research/fagmedier/config';
import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';

type N8nDataTableRowsResponse = {
  data?: unknown[];
  nextCursor?: string | null;
};

function readN8nApiBaseUrl(): string | null {
  const fromEnv = process.env.N8N_API_URL?.trim() || process.env.N8N_ADMIN_URL?.trim();
  const validated = validateAdminToolUrl(fromEnv);
  return validated?.replace(/\/+$/, '') ?? null;
}

function readN8nApiKey(): string | null {
  const key = process.env.N8N_API_KEY?.trim();
  return key || null;
}

async function resolveTableIdByName(
  tableName: string,
  baseUrl: string,
  apiKey: string,
  fetchImpl: FetchFn,
): Promise<string | null> {
  const envId =
    tableName === 'folkets_fagmedier'
      ? readFagmedierTableId()
      : tableName === 'folkets_fagmedier_status'
        ? readFagmedierStatusTableId()
        : tableName === 'rss_headline'
          ? process.env.N8N_RSS_HEADLINES_TABLE_ID?.trim()
          : null;
  if (envId) return envId;

  const url = `${baseUrl}/api/v1/data-tables?limit=100`;
  const result = await fetchJsonWithTimeout<{ data?: Array<{ id?: string; name?: string }> }>(
    url,
    {
      method: 'GET',
      headers: { Accept: 'application/json', 'X-N8N-API-KEY': apiKey },
    },
    fetchImpl,
  );
  if (!result.ok || !Array.isArray(result.data.data)) return null;
  const row = result.data.data.find((t) => t.name === tableName);
  return typeof row?.id === 'string' ? row.id : null;
}

export async function fetchN8nDataTableRows(
  tableName: string,
  options: {
    limit?: number;
    maxPages?: number;
    fetchImpl?: FetchFn;
    tableId?: string;
    sortBy?: string;
  } = {},
): Promise<
  | { ok: true; rows: unknown[]; pagesFetched: number; truncated: boolean }
  | { ok: false; reason: 'config' | 'missing_table' | 'http' }
> {
  const baseUrl = readN8nApiBaseUrl();
  const apiKey = readN8nApiKey();
  if (!baseUrl || !apiKey) return { ok: false, reason: 'config' };

  const fetchImpl = options.fetchImpl ?? fetch;
  const tableId =
    options.tableId?.trim() ||
    (await resolveTableIdByName(tableName, baseUrl, apiKey, fetchImpl));
  if (!tableId) return { ok: false, reason: 'missing_table' };

  const limit = options.limit ?? 200;
  const maxPages = options.maxPages ?? 3;
  const combined: unknown[] = [];
  let cursor: string | null = null;
  let pagesFetched = 0;
  let truncated = false;

  for (let page = 0; page < maxPages; page += 1) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (options.sortBy?.trim()) params.set('sortBy', options.sortBy.trim());
    if (cursor) params.set('cursor', cursor);
    const url = `${baseUrl}/api/v1/data-tables/${encodeURIComponent(tableId)}/rows?${params}`;
    const result = await fetchJsonWithTimeout<N8nDataTableRowsResponse>(
      url,
      {
        method: 'GET',
        headers: { Accept: 'application/json', 'X-N8N-API-KEY': apiKey },
      },
      fetchImpl,
    );
    if (!result.ok) return { ok: false, reason: 'http' };
    const rows = Array.isArray(result.data.data) ? result.data.data : [];
    combined.push(...rows);
    pagesFetched += 1;
    const next = result.data.nextCursor;
    if (typeof next === 'string' && next.trim()) cursor = next;
    else break;
    if (page === maxPages - 1) truncated = true;
  }

  return { ok: true, rows: combined, pagesFetched, truncated };
}
import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import {
  INTERESSE_SIGNAL_FETCH_LIMIT,
  INTERESSE_SIGNAL_MAX_FETCH_PAGES,
  readInteresseAggregatTableId,
} from '@/lib/admin/oppfanget/interesse-signaler/config';
import { parseInteresseAggregatRows } from '@/lib/admin/oppfanget/interesse-signaler/parse-row';
import type { InteresseAggregatRow } from '@/lib/admin/oppfanget/interesse-signaler/types';
import type { InteresseFetchMeta } from '@/lib/admin/oppfanget/interesse-signaler/aggregate';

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

export type InteresseN8nFetchResult =
  | {
      ok: true;
      rows: InteresseAggregatRow[];
      meta: InteresseFetchMeta;
    }
  | { ok: false; reason: 'config' | 'http' | 'timeout' | 'network' };

async function fetchInteressePage(
  baseUrl: string,
  apiKey: string,
  tableId: string,
  limit: number,
  cursor: string | null,
  fetchImpl: FetchFn,
): Promise<
  | { ok: true; rawRows: unknown[]; nextCursor: string | null }
  | { ok: false; reason: 'http' | 'timeout' | 'network' }
> {
  const params = new URLSearchParams({
    sortBy: 'run_at:desc',
    limit: String(limit),
  });
  if (cursor) params.set('cursor', cursor);
  const url = `${baseUrl}/api/v1/data-tables/${encodeURIComponent(tableId)}/rows?${params.toString()}`;

  const result = await fetchJsonWithTimeout<N8nDataTableRowsResponse>(
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-N8N-API-KEY': apiKey,
      },
    },
    fetchImpl,
  );

  if (!result.ok) {
    if (result.reason === 'http') return { ok: false, reason: 'http' };
    if (result.reason === 'timeout') return { ok: false, reason: 'timeout' };
    return { ok: false, reason: 'network' };
  }

  const rawRows = Array.isArray(result.data.data) ? result.data.data : [];
  const next = result.data.nextCursor;
  return {
    ok: true,
    rawRows,
    nextCursor: typeof next === 'string' && next.trim() ? next : null,
  };
}

export async function fetchInteresseAggregatRowsFromN8n(
  fetchImpl: FetchFn = fetch,
  tableId: string = readInteresseAggregatTableId(),
  limit: number = INTERESSE_SIGNAL_FETCH_LIMIT,
  maxPages: number = INTERESSE_SIGNAL_MAX_FETCH_PAGES,
): Promise<InteresseN8nFetchResult> {
  const baseUrl = readN8nApiBaseUrl();
  const apiKey = readN8nApiKey();
  if (!baseUrl || !apiKey) {
    return { ok: false, reason: 'config' };
  }

  const rawCombined: unknown[] = [];
  let cursor: string | null = null;
  let hasNextCursor = false;

  for (let page = 0; page < maxPages; page += 1) {
    const pageResult = await fetchInteressePage(baseUrl, apiKey, tableId, limit, cursor, fetchImpl);
    if (!pageResult.ok) {
      return { ok: false, reason: pageResult.reason };
    }
    rawCombined.push(...pageResult.rawRows);
    if (!pageResult.nextCursor) {
      hasNextCursor = false;
      break;
    }
    hasNextCursor = true;
    cursor = pageResult.nextCursor;
    if (page === maxPages - 1) {
      hasNextCursor = true;
    }
  }

  const rows = parseInteresseAggregatRows(rawCombined);
  const meta: InteresseFetchMeta = {
    rowCount: rows.length,
    limit,
    hasNextCursor,
  };

  return { ok: true, rows, meta };
}
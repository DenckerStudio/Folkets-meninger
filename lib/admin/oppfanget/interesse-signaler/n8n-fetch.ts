import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import {
  INTERESSE_SIGNAL_FETCH_LIMIT,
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

export async function fetchInteresseAggregatRowsFromN8n(
  fetchImpl: FetchFn = fetch,
  tableId: string = readInteresseAggregatTableId(),
  limit: number = INTERESSE_SIGNAL_FETCH_LIMIT,
): Promise<InteresseN8nFetchResult> {
  const baseUrl = readN8nApiBaseUrl();
  const apiKey = readN8nApiKey();
  if (!baseUrl || !apiKey) {
    return { ok: false, reason: 'config' };
  }

  const params = new URLSearchParams({
    sortBy: 'run_at:desc',
    limit: String(limit),
  });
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
  const rows = parseInteresseAggregatRows(rawRows);
  const meta: InteresseFetchMeta = {
    rowCount: rows.length,
    limit,
    hasNextCursor: Boolean(result.data.nextCursor),
  };

  return { ok: true, rows, meta };
}
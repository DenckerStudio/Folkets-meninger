import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import type { SystemHealthN8n, SystemHealthN8nRecentRun } from '@/lib/admin/system-health/types';

const DEFAULT_N8N_ADMIN_URL = 'https://n8n.heyklever.app';
const MAX_FAILED_PAGES = 4;
const PAGE_LIMIT = 250;

type N8nExecutionRow = {
  id?: string | number;
  status?: string;
  startedAt?: string | null;
  stoppedAt?: string | null;
  workflowId?: string | number | null;
};

type N8nExecutionListResponse = {
  data?: N8nExecutionRow[];
  nextCursor?: string | null;
};

function readN8nApiBaseUrl(): string | null {
  const fromEnv = process.env.N8N_API_URL?.trim() || process.env.N8N_ADMIN_URL?.trim();
  const validated = validateAdminToolUrl(fromEnv ?? DEFAULT_N8N_ADMIN_URL);
  return validated?.replace(/\/+$/, '') ?? null;
}

export function readN8nAdminUrl(): string {
  const fromEnv = process.env.N8N_ADMIN_URL?.trim() || process.env.N8N_API_URL?.trim();
  return validateAdminToolUrl(fromEnv ?? DEFAULT_N8N_ADMIN_URL) ?? DEFAULT_N8N_ADMIN_URL;
}

function mapRecentRun(row: N8nExecutionRow): SystemHealthN8nRecentRun {
  return {
    id: row.id != null ? String(row.id) : '—',
    status: row.status?.trim() || 'unknown',
    startedAt: row.startedAt ?? null,
    stoppedAt: row.stoppedAt ?? null,
    workflowId: row.workflowId != null ? String(row.workflowId) : null,
  };
}

async function listExecutions(
  baseUrl: string,
  apiKey: string,
  query: Record<string, string>,
  fetchImpl: FetchFn,
): Promise<N8nExecutionListResponse | null> {
  const params = new URLSearchParams(query);
  const url = `${baseUrl}/api/v1/executions?${params.toString()}`;
  const result = await fetchJsonWithTimeout<N8nExecutionListResponse>(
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
  if (!result.ok) return null;
  return result.data;
}

export async function loadSystemHealthN8n(fetchImpl: FetchFn = fetch): Promise<SystemHealthN8n> {
  const apiKey = process.env.N8N_API_KEY?.trim();
  if (!apiKey) {
    return { status: 'not_configured' };
  }

  const baseUrl = readN8nApiBaseUrl();
  if (!baseUrl) {
    return { status: 'not_configured' };
  }

  const startedAfter = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const recent = await listExecutions(
    baseUrl,
    apiKey,
    { limit: '5', includeData: 'false' },
    fetchImpl,
  );
  if (!recent) {
    return { status: 'unavailable' };
  }

  let failedLast24Hours = 0;
  let failedCountCapped = false;
  let cursor: string | undefined;

  for (let page = 0; page < MAX_FAILED_PAGES; page += 1) {
    const query: Record<string, string> = {
      limit: String(PAGE_LIMIT),
      status: 'error',
      startedAfter,
      includeData: 'false',
    };
    if (cursor) query.cursor = cursor;

    const failedPage = await listExecutions(baseUrl, apiKey, query, fetchImpl);
    if (!failedPage) {
      return { status: 'unavailable' };
    }

    failedLast24Hours += failedPage.data?.length ?? 0;
    const next = failedPage.nextCursor?.trim();
    if (!next) break;
    cursor = next;
    if (page === MAX_FAILED_PAGES - 1) {
      failedCountCapped = true;
    }
  }

  return {
    status: 'ready',
    adminUrl: readN8nAdminUrl(),
    failedLast24Hours,
    failedCountCapped,
    recentRuns: (recent.data ?? []).map(mapRecentRun),
  };
}
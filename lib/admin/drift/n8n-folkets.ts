import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import { readN8nAdminUrl } from '@/lib/admin/system-health/n8n';
import { isN8nWorkflowExcluded } from '@/lib/admin/drift/n8n-folkets-filter';
import { isN8nWorkflowManualRerunAllowed } from '@/lib/admin/drift/n8n-rerun-allowlist';
import type { DriftN8nAutomationsPayload, DriftN8nRunRow, DriftN8nWorkflowRow } from '@/lib/admin/drift/types';

type N8nFolderRow = { id?: string; name?: string };
type N8nFolderListResponse = { data?: N8nFolderRow[] };

type N8nWorkflowRow = {
  id?: string;
  name?: string;
  active?: boolean;
  parentFolderId?: string | null;
  tags?: Array<{ name?: string }>;
};

type N8nWorkflowListResponse = { data?: N8nWorkflowRow[] };

type N8nExecutionRow = {
  id?: string | number;
  status?: string;
  startedAt?: string | null;
  stoppedAt?: string | null;
  workflowId?: string | number | null;
  data?: { resultData?: { error?: { message?: string } } };
};

type N8nExecutionListResponse = { data?: N8nExecutionRow[] };

function readN8nApiBaseUrl(): string | null {
  const fromEnv = process.env.N8N_API_URL?.trim() || process.env.N8N_ADMIN_URL?.trim();
  const validated = validateAdminToolUrl(fromEnv);
  return validated?.replace(/\/+$/, '') ?? null;
}

async function n8nFetch<T>(
  path: string,
  apiKey: string,
  fetchImpl: FetchFn,
): Promise<{ ok: true; data: T } | { ok: false }> {
  const baseUrl = readN8nApiBaseUrl();
  if (!baseUrl) return { ok: false };
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const result = await fetchJsonWithTimeout<T>(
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
  if (!result.ok) return { ok: false };
  return { ok: true, data: result.data };
}

function mapRun(row: N8nExecutionRow): DriftN8nRunRow {
  const errorMessage =
    row.data?.resultData?.error?.message?.trim() ||
    (row.status === 'error' ? 'Feilet' : null);
  return {
    id: row.id != null ? String(row.id) : '—',
    status: row.status?.trim() || 'unknown',
    startedAt: row.startedAt ?? null,
    stoppedAt: row.stoppedAt ?? null,
    errorMessage,
  };
}

export async function loadDriftN8nAutomations(
  fetchImpl: FetchFn = fetch,
): Promise<DriftN8nAutomationsPayload> {
  const apiKey = process.env.N8N_API_KEY?.trim();
  if (!apiKey) {
    return { status: 'not_configured' };
  }
  if (!readN8nApiBaseUrl()) {
    return { status: 'not_configured' };
  }

  const [foldersResult, workflowsResult] = await Promise.all([
    n8nFetch<N8nFolderListResponse>('/api/v1/folders', apiKey, fetchImpl),
    n8nFetch<N8nWorkflowListResponse>('/api/v1/workflows?limit=250', apiKey, fetchImpl),
  ]);

  if (!workflowsResult.ok) {
    return { status: 'unavailable', message: 'Kunne ikke hente workflows fra n8n.' };
  }

  const folderNameById = new Map<string, string>();
  if (foldersResult.ok) {
    for (const folder of foldersResult.data.data ?? []) {
      if (folder.id && folder.name) {
        folderNameById.set(String(folder.id), folder.name);
      }
    }
  }

  const includedWorkflows: N8nWorkflowRow[] = [];
  for (const workflow of workflowsResult.data.data ?? []) {
    const folderId = workflow.parentFolderId != null ? String(workflow.parentFolderId) : null;
    const folderName = folderId ? (folderNameById.get(folderId) ?? null) : null;
    if (isN8nWorkflowExcluded({ folderName, tags: workflow.tags })) {
      continue;
    }
    includedWorkflows.push(workflow);
  }

  const recentByWorkflow = new Map<string, DriftN8nRunRow>();
  const recentList = await n8nFetch<N8nExecutionListResponse>(
    '/api/v1/executions?limit=40&includeData=true',
    apiKey,
    fetchImpl,
  );
  if (recentList.ok) {
    for (const run of recentList.data.data ?? []) {
      const workflowId = run.workflowId != null ? String(run.workflowId) : '';
      if (!workflowId || recentByWorkflow.has(workflowId)) continue;
      recentByWorkflow.set(workflowId, mapRun(run));
    }
  }

  const workflows: DriftN8nWorkflowRow[] = includedWorkflows
    .map((workflow) => {
      const id = workflow.id != null ? String(workflow.id) : '';
      if (!id) return null;
      const folderId = workflow.parentFolderId != null ? String(workflow.parentFolderId) : null;
      const folderName = folderId ? (folderNameById.get(folderId) ?? null) : null;
      return {
        id,
        name: workflow.name?.trim() || `Workflow ${id}`,
        active: Boolean(workflow.active),
        folderName,
        latestRun: recentByWorkflow.get(id) ?? null,
        canManualRerun: isN8nWorkflowManualRerunAllowed(id),
      };
    })
    .filter((row): row is DriftN8nWorkflowRow => row !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'nb'));

  return {
    status: 'ready',
    adminUrl: readN8nAdminUrl(),
    workflows,
  };
}

export async function isN8nWorkflowAccessibleForDrift(
  workflowId: string,
  fetchImpl: FetchFn = fetch,
): Promise<boolean> {
  const payload = await loadDriftN8nAutomations(fetchImpl);
  if (payload.status !== 'ready') return false;
  return payload.workflows.some((row) => row.id === workflowId);
}

export async function runN8nWorkflowManually(
  workflowId: string,
  fetchImpl: FetchFn = fetch,
): Promise<{ ok: true; executionId: string | null } | { ok: false; status: number; message: string }> {
  const trimmedId = workflowId.trim();
  if (!isN8nWorkflowManualRerunAllowed(trimmedId)) {
    return { ok: false, status: 403, message: 'Workflow er ikke på trygg-listen for manuell kjøring.' };
  }

  const accessible = await isN8nWorkflowAccessibleForDrift(trimmedId, fetchImpl);
  if (!accessible) {
    return { ok: false, status: 404, message: 'Workflow finnes ikke eller er utelatt.' };
  }

  const apiKey = process.env.N8N_API_KEY?.trim();
  const baseUrl = readN8nApiBaseUrl();
  if (!apiKey || !baseUrl) {
    return { ok: false, status: 503, message: 'n8n er ikke konfigurert.' };
  }

  const url = `${baseUrl}/api/v1/workflows/${encodeURIComponent(trimmedId)}/run`;
  const result = await fetchJsonWithTimeout<{ data?: { executionId?: string } }>(
    url,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-N8N-API-KEY': apiKey,
      },
      body: JSON.stringify({}),
    },
    fetchImpl,
    15_000,
  );

  if (!result.ok) {
    return { ok: false, status: 502, message: 'n8n startet ikke workflowen.' };
  }

  const executionId =
    result.data.data?.executionId != null ? String(result.data.data.executionId) : null;
  return { ok: true, executionId };
}
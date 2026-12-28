import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import { readN8nAdminUrl } from '@/lib/admin/system-health/n8n';
import { isN8nWorkflowIdAllowedInDrift } from '@/lib/admin/drift/n8n-folkets-workflow-allowlist';
import {
  isN8nPublicManualExecutionSupported,
  isN8nWorkflowManualRerunAllowed,
} from '@/lib/admin/drift/n8n-rerun-allowlist';
import type { DriftN8nAutomationsPayload, DriftN8nRunRow, DriftN8nWorkflowRow } from '@/lib/admin/drift/types';

type N8nWorkflowRow = {
  id?: string;
  name?: string;
  active?: boolean;
  isArchived?: boolean;
};

type N8nWorkflowListResponse = { data?: N8nWorkflowRow[]; nextCursor?: string | null };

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
  options: { method?: 'GET' | 'POST'; body?: string } = {},
): Promise<{ ok: true; data: T } | { ok: false; status?: number }> {
  const baseUrl = readN8nApiBaseUrl();
  if (!baseUrl) return { ok: false };
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const result = await fetchJsonWithTimeout<T>(
    url,
    {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        'X-N8N-API-KEY': apiKey,
      },
      ...(options.body ? { body: options.body } : {}),
    },
    fetchImpl,
  );
  if (!result.ok) return { ok: false, status: result.status };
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

export function isN8nWorkflowArchivedForDrift(workflow: N8nWorkflowRow | null | undefined): boolean {
  return Boolean(workflow?.isArchived);
}

function workflowPassesDriftInclusion(workflow: N8nWorkflowRow): boolean {
  const id = workflow.id != null ? String(workflow.id) : '';
  if (!id) return false;
  if (isN8nWorkflowArchivedForDrift(workflow)) return false;
  return isN8nWorkflowIdAllowedInDrift(id);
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

  const allWorkflowRows: N8nWorkflowRow[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const query = new URLSearchParams({ limit: '100' });
    if (cursor) query.set('cursor', cursor);
    const workflowsResult = await n8nFetch<N8nWorkflowListResponse>(
      `/api/v1/workflows?${query.toString()}`,
      apiKey,
      fetchImpl,
    );
    if (!workflowsResult.ok) {
      return { status: 'unavailable', message: 'Kunne ikke hente workflows fra n8n.' };
    }
    allWorkflowRows.push(...(workflowsResult.data.data ?? []));
    const next = workflowsResult.data.nextCursor?.trim();
    if (!next) break;
    cursor = next;
  }

  const includedWorkflows = allWorkflowRows.filter((workflow) => workflowPassesDriftInclusion(workflow));

  const includedIds = new Set(
    includedWorkflows
      .map((workflow) => (workflow.id != null ? String(workflow.id) : ''))
      .filter(Boolean),
  );

  const recentByWorkflow = new Map<string, DriftN8nRunRow>();
  const recentList = await n8nFetch<N8nExecutionListResponse>(
    '/api/v1/executions?limit=40&includeData=true',
    apiKey,
    fetchImpl,
  );
  if (recentList.ok) {
    for (const run of recentList.data.data ?? []) {
      const workflowId = run.workflowId != null ? String(run.workflowId) : '';
      if (!workflowId || !includedIds.has(workflowId) || recentByWorkflow.has(workflowId)) continue;
      recentByWorkflow.set(workflowId, mapRun(run));
    }
  }

  const manualRerunSupported = isN8nPublicManualExecutionSupported();

  const workflows: DriftN8nWorkflowRow[] = includedWorkflows
    .flatMap((workflow): DriftN8nWorkflowRow[] => {
      const id = workflow.id != null ? String(workflow.id) : '';
      if (!id) return [];
      const canManualRerun =
        manualRerunSupported &&
        isN8nWorkflowManualRerunAllowed({
          workflowId: id,
          active: Boolean(workflow.active),
          name: workflow.name,
        });
      return [
        {
          id,
          name: workflow.name?.trim() || `Workflow ${id}`,
          active: Boolean(workflow.active),
          folderName: null,
          latestRun: recentByWorkflow.get(id) ?? null,
          canManualRerun,
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'nb'));

  return {
    status: 'ready',
    adminUrl: readN8nAdminUrl(),
    workflows,
  };
}

async function fetchN8nWorkflowById(
  workflowId: string,
  apiKey: string,
  fetchImpl: FetchFn,
): Promise<N8nWorkflowRow | null> {
  const result = await n8nFetch<N8nWorkflowRow>(
    `/api/v1/workflows/${encodeURIComponent(workflowId)}`,
    apiKey,
    fetchImpl,
  );
  if (!result.ok) return null;
  return result.data;
}

export async function isN8nWorkflowAccessibleForDrift(
  workflowId: string,
  fetchImpl: FetchFn = fetch,
): Promise<boolean> {
  const trimmedId = workflowId.trim();
  if (!isN8nWorkflowIdAllowedInDrift(trimmedId)) return false;

  const apiKey = process.env.N8N_API_KEY?.trim();
  if (!apiKey || !readN8nApiBaseUrl()) return false;

  const workflow = await fetchN8nWorkflowById(trimmedId, apiKey, fetchImpl);
  if (!workflow) return false;

  return workflowPassesDriftInclusion(workflow);
}

export async function runN8nWorkflowManually(
  workflowId: string,
  _fetchImpl: FetchFn = fetch,
): Promise<{ ok: true; executionId: string | null } | { ok: false; status: number; message: string }> {
  void workflowId;
  return {
    ok: false,
    status: 501,
    message:
      'Manuell kjøring via n8n API er ikke tilgjengelig på denne instansen. Bruk n8n-grensesnittet eller webhook.',
  };
}
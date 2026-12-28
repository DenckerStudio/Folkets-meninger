import { normalizeN8nLabel } from '@/lib/admin/drift/n8n-folkets-filter';

/**
 * Trygge n8n-workflows for manuell re-kjøring fra admin (sync/utkast — ikke publisering).
 * Tom som standard: n8n Public API har ikke stabil «execute»-endepunkt (se runN8nWorkflowManually).
 * Eventuelle ID-er i N8N_DRIFT_RERUN_WORKFLOW_IDS må fortsatt passere aktiv + trygg-navn-sjekk.
 */
export const DEFAULT_N8N_DRIFT_RERUN_WORKFLOW_IDS = [] as const;

const BLOCKED_WORKFLOW_IDS = new Set([
  'GP666Zq84qc19tcE',
  'IkedEmJEJFqj7ZnM',
  'm6lHrqTxSVdJTcma',
  'rwiy05sitrv5QDbQ',
  'iBNVwqPIsvf0JmTc',
  'VX3uRDi7cVRwpxuQ',
]);

const DANGEROUS_NAME_SNIPPETS = [
  'publish',
  'publiser',
  'send',
  'newsletter',
  'listmonk',
  'slack',
  'bluesky',
  'some',
  'notify',
  'varsle',
  'error',
  'pipeline',
  'helse',
  'embedding',
  'motforslag',
] as const;

function readEnvRerunWorkflowIds(): string[] {
  const raw = process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function readN8nDriftRerunWorkflowIdCandidates(): Set<string> {
  return new Set([...DEFAULT_N8N_DRIFT_RERUN_WORKFLOW_IDS, ...readEnvRerunWorkflowIds()]);
}

export function isN8nWorkflowNameSafeForManualRerun(name: string | null | undefined): boolean {
  const normalized = normalizeN8nLabel(name);
  if (!normalized) return false;
  return !DANGEROUS_NAME_SNIPPETS.some((snippet) => normalized.includes(snippet));
}

export function isN8nWorkflowManualRerunAllowed(args: {
  workflowId: string;
  active: boolean;
  name: string | null | undefined;
}): boolean {
  if (!isN8nPublicManualExecutionSupported()) return false;
  const id = args.workflowId.trim();
  if (!id || !args.active) return false;
  if (BLOCKED_WORKFLOW_IDS.has(id)) return false;
  if (!readN8nDriftRerunWorkflowIdCandidates().has(id)) return false;
  return isN8nWorkflowNameSafeForManualRerun(args.name);
}

/** n8n Public API v1 har ikke dokumentert POST /workflows/{id}/run eller /execute på self-hosted. */
export function isN8nPublicManualExecutionSupported(): boolean {
  return false;
}
/**
 * Trygge n8n-workflows for manuell re-kjøring fra admin (sync/utkast — ikke publisering).
 * Overstyr med kommaseparert N8N_DRIFT_RERUN_WORKFLOW_IDS ved behov.
 */
export const DEFAULT_N8N_DRIFT_RERUN_WORKFLOW_IDS = [
  'GP666Zq84qc19tcE',
  'IkedEmJEJFqj7ZnM',
  'm6lHrqTxSVdJTcma',
] as const;

export function readN8nDriftRerunWorkflowIds(): Set<string> {
  const raw = process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS?.trim();
  const fromEnv = raw
    ? raw
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
    : [...DEFAULT_N8N_DRIFT_RERUN_WORKFLOW_IDS];
  return new Set(fromEnv);
}

export function isN8nWorkflowManualRerunAllowed(workflowId: string): boolean {
  return readN8nDriftRerunWorkflowIds().has(workflowId.trim());
}
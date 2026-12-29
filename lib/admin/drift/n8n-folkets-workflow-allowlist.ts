/**
 * Eksplisitt allowliste for Folkets Meninger-workflows i drift-visningen.
 * Live n8n har ingen pålitelig mappe/tag-metadata på workflow-listen.
 *
 * @see workflows/n8n/README.md
 * @see docs/agents/fm-admin-statistikk-drift-migration.md
 */

/** Kjente Folkets Meninger-workflows (aldri Personlig / FRID IKS-mapper). */
export const N8N_DRIFT_FOLKETS_MENINGER_WORKFLOW_IDS = [
  'tAdwwohsoX9llBJT',
  '6yLmwzCE77iEImyN',
  'dghlVbnTys9JQba5',
  'pKL4695K6tDYNUtR',
  'bUPThiZkOjuF2nui',
  'rJXBtNFGpXFrqdsB',
  '09xFUi4itBKycff1',
  'tmvmi14OzKi157sc',
  'GP666Zq84qc19tcE',
  'm6lHrqTxSVdJTcma',
  'rwiy05sitrv5QDbQ',
  'VX3uRDi7cVRwpxuQ',
  'iBNVwqPIsvf0JmTc',
  'RsG01PlndM8I58mD',
  'Cl2Gfg5F1VOatkQK',
] as const;

/** Reddit-workflows som ikke skal vises i drift (arkivert / pauset). */
export const N8N_DRIFT_EXCLUDED_WORKFLOW_IDS = [
  'UAwfXhnIDlncFWll',
  'P2mEUkNTpU0cJ8pG',
  'VRFjHBje6pF3MLLe',
  'wjLoNEHtZIMWvKSQ',
  'URB2VrJKGWbO6X38',
  'Jkwh30CqsyTu2LSL',
  'qBXPpT3tQenQJb4A',
] as const;

function readEnvVisibleWorkflowIds(): string[] {
  const raw = process.env.N8N_DRIFT_VISIBLE_WORKFLOW_IDS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function readN8nDriftVisibleWorkflowIds(): Set<string> {
  const ids = new Set<string>(N8N_DRIFT_FOLKETS_MENINGER_WORKFLOW_IDS);
  for (const id of readEnvVisibleWorkflowIds()) {
    ids.add(id);
  }
  return ids;
}

export function isN8nWorkflowIdExcludedFromDrift(workflowId: string | null | undefined): boolean {
  const id = workflowId?.trim();
  if (!id) return false;
  return (N8N_DRIFT_EXCLUDED_WORKFLOW_IDS as readonly string[]).includes(id);
}

export function isN8nWorkflowIdAllowedInDrift(workflowId: string | null | undefined): boolean {
  const id = workflowId?.trim();
  if (!id) return false;
  if (isN8nWorkflowIdExcludedFromDrift(id)) return false;
  return readN8nDriftVisibleWorkflowIds().has(id);
}
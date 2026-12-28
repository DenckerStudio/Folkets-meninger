import assert from 'node:assert/strict';
import {
  isN8nPublicManualExecutionSupported,
  isN8nWorkflowManualRerunAllowed,
} from '@/lib/admin/drift/n8n-rerun-allowlist';

const saved = process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS;

process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS = 'wf-draft-sync-1';
assert.equal(
  isN8nWorkflowManualRerunAllowed({
    workflowId: 'wf-draft-sync-1',
    active: true,
    name: 'Analytics HTTP daily (utkast)',
  }),
  false,
);

assert.equal(
  isN8nWorkflowManualRerunAllowed({
    workflowId: 'm6lHrqTxSVdJTcma',
    active: true,
    name: 'pipeline-helse',
  }),
  false,
);

process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS = 'wf-draft-sync-1';
assert.equal(
  isN8nWorkflowManualRerunAllowed({
    workflowId: 'wf-publish-live',
    active: true,
    name: 'Publiser SoMe',
  }),
  false,
);

if (saved === undefined) delete process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS;
else process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS = saved;

assert.equal(isN8nPublicManualExecutionSupported(), false);

console.log('lib/admin/drift/n8n-rerun-allowlist.test.ts: ok');
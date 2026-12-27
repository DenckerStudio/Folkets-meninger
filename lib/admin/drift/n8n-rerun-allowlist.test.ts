import assert from 'node:assert/strict';
import {
  DEFAULT_N8N_DRIFT_RERUN_WORKFLOW_IDS,
  isN8nWorkflowManualRerunAllowed,
} from '@/lib/admin/drift/n8n-rerun-allowlist';

const saved = process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS;

process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS = 'wf-test-1,wf-test-2';
assert.equal(isN8nWorkflowManualRerunAllowed('wf-test-1'), true);
assert.equal(isN8nWorkflowManualRerunAllowed('wf-publish'), false);

if (saved === undefined) delete process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS;
else process.env.N8N_DRIFT_RERUN_WORKFLOW_IDS = saved;

assert.ok(DEFAULT_N8N_DRIFT_RERUN_WORKFLOW_IDS.length >= 1);

console.log('lib/admin/drift/n8n-rerun-allowlist.test.ts: ok');
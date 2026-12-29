import assert from 'node:assert/strict';
import {
  isN8nWorkflowIdAllowedInDrift,
  N8N_DRIFT_FOLKETS_MENINGER_WORKFLOW_IDS,
  readN8nDriftVisibleWorkflowIds,
} from '@/lib/admin/drift/n8n-folkets-workflow-allowlist';
import { isN8nWorkflowArchivedForDrift } from '@/lib/admin/drift/n8n-folkets';

assert.ok(N8N_DRIFT_FOLKETS_MENINGER_WORKFLOW_IDS.includes('GP666Zq84qc19tcE'));
assert.ok(N8N_DRIFT_FOLKETS_MENINGER_WORKFLOW_IDS.includes('RsG01PlndM8I58mD'));
assert.ok(N8N_DRIFT_FOLKETS_MENINGER_WORKFLOW_IDS.includes('Cl2Gfg5F1VOatkQK'));
assert.equal(isN8nWorkflowIdAllowedInDrift('IkedEmJEJFqj7ZnM'), false);
assert.equal(isN8nWorkflowIdAllowedInDrift('m6lHrqTxSVdJTcma'), true);
assert.equal(isN8nWorkflowIdAllowedInDrift('UAwfXhnIDlncFWll'), false);

const prev = process.env.N8N_DRIFT_VISIBLE_WORKFLOW_IDS;
process.env.N8N_DRIFT_VISIBLE_WORKFLOW_IDS = 'custom-wf-1';
assert.equal(readN8nDriftVisibleWorkflowIds().has('custom-wf-1'), true);
if (prev === undefined) delete process.env.N8N_DRIFT_VISIBLE_WORKFLOW_IDS;
else process.env.N8N_DRIFT_VISIBLE_WORKFLOW_IDS = prev;

assert.equal(isN8nWorkflowArchivedForDrift({ id: 'x', isArchived: true }), true);
assert.equal(isN8nWorkflowArchivedForDrift({ id: 'x', isArchived: false }), false);

console.log('lib/admin/drift/n8n-folkets-workflow-allowlist.test.ts: ok');
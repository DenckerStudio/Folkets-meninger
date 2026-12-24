import assert from 'node:assert/strict';
import {
  resolveWorkflowStatus,
  workflowStatusBadge,
} from '@/lib/admin/publishing-studio/draft-state';

assert.equal(
  resolveWorkflowStatus({ workflowStatus: 'draft', scheduledAt: '2026-12-25T10:00:00.000Z' }),
  'scheduled',
);

assert.equal(
  resolveWorkflowStatus({ workflowStatus: 'scheduled', scheduledAt: null }),
  'scheduled',
);

assert.equal(workflowStatusBadge('draft').label, 'Utkast');
assert.equal(workflowStatusBadge('scheduled').label, 'Planlagt utkast');

console.log('lib/admin/publishing-studio/draft-state.test.ts: ok');
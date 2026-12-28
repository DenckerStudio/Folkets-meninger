import assert from 'node:assert/strict';
import {
  publishingDraftApprovedForExternalSync,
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
assert.equal(workflowStatusBadge('avvist').label, 'Avvist');
assert.equal(workflowStatusBadge('til_godkjenning').label, 'Til godkjenning');
assert.equal(workflowStatusBadge('godkjent').label, 'Godkjent');
assert.equal(publishingDraftApprovedForExternalSync('godkjent'), true);
assert.equal(publishingDraftApprovedForExternalSync('draft'), false);
assert.equal(
  resolveWorkflowStatus({ workflowStatus: 'avvist', scheduledAt: '2026-12-25T10:00:00.000Z' }),
  'avvist',
);

assert.equal(
  resolveWorkflowStatus({
    workflowStatus: 'til_godkjenning',
    scheduledAt: '2026-12-25T10:00:00.000Z',
  }),
  'til_godkjenning',
);

console.log('lib/admin/publishing-studio/draft-state.test.ts: ok');
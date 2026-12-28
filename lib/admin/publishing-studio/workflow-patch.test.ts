import assert from 'node:assert/strict';
import {
  publishingSomeDraftQueuedForApproval,
  resolvePublishingWorkflowPatch,
  somePatchTouchesContent,
} from '@/lib/admin/publishing-studio/workflow-patch';
import { someDraftPatchSchema, publishingDraftGodkjenningPatchSchema } from '@/lib/admin/publishing-studio/schemas';

assert.equal(somePatchTouchesContent({ body_text: 'Ny' }), true);
assert.equal(somePatchTouchesContent({ scheduled_at: '2027-01-01T08:00:00.000Z' }), false);

const approve = resolvePublishingWorkflowPatch({
  existing: 'til_godkjenning',
  patch: { workflow_status: 'godkjent' },
  touchesContent: false,
});
assert.equal(approve.ok, true);
if (approve.ok) assert.equal(approve.workflowStatus, 'godkjent');

const blockedGodkjent = resolvePublishingWorkflowPatch({
  existing: 'draft',
  patch: { workflow_status: 'godkjent' },
  touchesContent: false,
});
assert.equal(blockedGodkjent.ok, false);

const editApproved = resolvePublishingWorkflowPatch({
  existing: 'godkjent',
  patch: { body_text: 'Endret' },
  touchesContent: true,
});
assert.equal(editApproved.ok, true);
if (editApproved.ok) assert.equal(editApproved.workflowStatus, 'draft');

const rescheduleApproved = resolvePublishingWorkflowPatch({
  existing: 'godkjent',
  patch: { scheduled_at: '2027-06-01T08:00:00.000Z' },
  touchesContent: false,
});
assert.equal(rescheduleApproved.ok, true);
if (rescheduleApproved.ok) assert.equal(rescheduleApproved.workflowStatus, 'godkjent');

assert.equal(
  publishingSomeDraftQueuedForApproval({
    workflowStatus: 'draft',
    autoSourceKind: 'stortinget_activity',
    generationFingerprint: 'sak:1:vote',
  }),
  true,
);

assert.equal(someDraftPatchSchema.safeParse({ workflow_status: 'godkjent' }).success, false);
assert.equal(publishingDraftGodkjenningPatchSchema.safeParse({ workflow_status: 'godkjent' }).success, true);

console.log('lib/admin/publishing-studio/workflow-patch.test.ts: ok');
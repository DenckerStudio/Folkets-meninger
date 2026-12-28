import assert from 'node:assert/strict';
import {
  patchOnlySchedules,
  publishingSomeDraftQueuedForApproval,
  resolvePublishingWorkflowPatch,
} from '@/lib/admin/publishing-studio/workflow-patch';

assert.equal(patchOnlySchedules({ scheduled_at: '2030-01-01T10:00:00.000Z' }), true);
assert.equal(patchOnlySchedules({ scheduled_at: '2030-01-01T10:00:00.000Z', body_text: 'x' }), false);

const scheduleOnlyTilGodkjenning = resolvePublishingWorkflowPatch({
  existing: 'til_godkjenning',
  patch: { scheduled_at: '2030-06-15T06:00:00.000Z' },
  touchesContent: false,
});
assert.equal(scheduleOnlyTilGodkjenning.ok, true);
if (scheduleOnlyTilGodkjenning.ok) {
  assert.equal(scheduleOnlyTilGodkjenning.workflowStatus, 'til_godkjenning');
}

const scheduleOnlyGodkjent = resolvePublishingWorkflowPatch({
  existing: 'godkjent',
  patch: { scheduled_at: '2030-06-15T06:00:00.000Z' },
  touchesContent: false,
});
assert.equal(scheduleOnlyGodkjent.ok, true);
if (scheduleOnlyGodkjent.ok) {
  assert.equal(scheduleOnlyGodkjent.workflowStatus, 'godkjent');
}

assert.equal(
  publishingSomeDraftQueuedForApproval({
    workflowStatus: 'draft',
    autoSourceKind: 'editorial_insight',
    generationFingerprint: 'fp-1',
  }),
  true,
);

assert.equal(
  publishingSomeDraftQueuedForApproval({
    workflowStatus: 'draft',
    autoSourceKind: null,
    generationFingerprint: null,
  }),
  false,
);

console.log('lib/admin/publishing-studio/workflow-patch.test.ts: ok');
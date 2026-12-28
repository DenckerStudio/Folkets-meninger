import assert from 'node:assert/strict';
import {
  publishingNewsletterDraftQueuedForApproval,
  publishingSomeDraftQueuedForApproval,
  resolvePublishingWorkflowPatch,
  somePatchTouchesContent,
  somePostizInternalSyncPatch,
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

const reschedulePending = resolvePublishingWorkflowPatch({
  existing: 'til_godkjenning',
  patch: {
    scheduled_at: '2027-06-01T08:00:00.000Z',
    workflow_status: 'scheduled',
  },
  touchesContent: false,
});
assert.equal(reschedulePending.ok, true);
if (reschedulePending.ok) assert.equal(reschedulePending.workflowStatus, 'til_godkjenning');

const scheduledBypass = resolvePublishingWorkflowPatch({
  existing: 'til_godkjenning',
  patch: { workflow_status: 'scheduled' },
  touchesContent: false,
});
assert.equal(scheduledBypass.ok, true);
if (scheduledBypass.ok) assert.equal(scheduledBypass.workflowStatus, 'til_godkjenning');

assert.equal(somePostizInternalSyncPatch({ postiz_draft_ref: 'p1', link_url: 'https://fm.no/s/x' }), true);
const postizMetaClient = resolvePublishingWorkflowPatch({
  existing: 'godkjent',
  patch: { postiz_draft_ref: 'p1', link_url: 'https://fm.no/s/x' },
  touchesContent: true,
});
assert.equal(postizMetaClient.ok, true);
if (postizMetaClient.ok) assert.equal(postizMetaClient.workflowStatus, 'draft');

const postizMetaServer = resolvePublishingWorkflowPatch({
  existing: 'godkjent',
  patch: { postiz_draft_ref: 'p1', link_url: 'https://fm.no/s/x' },
  touchesContent: true,
  allowPostizInternalSync: true,
});
assert.equal(postizMetaServer.ok, true);
if (postizMetaServer.ok) assert.equal(postizMetaServer.workflowStatus, 'godkjent');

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

assert.equal(
  publishingNewsletterDraftQueuedForApproval({
    workflowStatus: 'draft',
    bodyHtml: '<p>Ukentlig</p>',
    weeklySources: null,
  }),
  true,
);

assert.equal(
  publishingNewsletterDraftQueuedForApproval({
    workflowStatus: 'scheduled',
    bodyHtml: '<p>Ukentlig</p>',
    weeklySources: null,
  }),
  true,
);

assert.equal(
  publishingSomeDraftQueuedForApproval({
    workflowStatus: 'scheduled',
    autoSourceKind: 'editorial_insight',
    generationFingerprint: 'innsikt:abc',
  }),
  true,
);

const schedulePendingNewsletter = resolvePublishingWorkflowPatch({
  existing: 'draft',
  patch: { scheduled_at: '2027-06-01T08:00:00.000Z' },
  touchesContent: false,
  pendingStudioApproval: true,
});
assert.equal(schedulePendingNewsletter.ok, true);
if (schedulePendingNewsletter.ok) {
  assert.equal(schedulePendingNewsletter.workflowStatus, 'til_godkjenning');
}

const rejectRescheduleAvvist = resolvePublishingWorkflowPatch({
  existing: 'avvist',
  patch: { scheduled_at: '2027-06-01T08:00:00.000Z' },
  touchesContent: false,
});
assert.equal(rejectRescheduleAvvist.ok, false);

assert.equal(
  publishingSomeDraftQueuedForApproval({
    workflowStatus: 'scheduled',
    autoSourceKind: 'editorial_insight',
    generationFingerprint: 'fp',
    postizDraftRef: 'postiz-9',
  }),
  false,
);

assert.equal(
  publishingNewsletterDraftQueuedForApproval({
    workflowStatus: 'scheduled',
    bodyHtml: '<p>Uke</p>',
    weeklySources: null,
    listmonkCampaignRef: 'lm-1',
  }),
  false,
);

console.log('lib/admin/publishing-studio/workflow-patch.test.ts: ok');
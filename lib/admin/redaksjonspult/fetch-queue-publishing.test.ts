import assert from 'node:assert/strict';
import { editorialQueueItemKey } from '@/lib/admin/redaksjonspult/types';
import { publishingSomeDraftQueuedForApproval } from '@/lib/admin/publishing-studio/workflow-patch';

const draftId = '22222222-2222-4222-8222-222222222222';
const draft = {
  id: draftId,
  workflowStatus: 'draft' as const,
  autoSourceKind: 'editorial_insight',
  generationFingerprint: 'innsikt:theme:stable:some',
  channel: 'bluesky' as const,
  bodyText: 'Kort SoMe-tekst',
  relatedTitle: 'Tema fra innsikt',
  updatedAt: '2026-06-01T08:00:00.000Z',
  createdAt: '2026-06-01T08:00:00.000Z',
  scheduledAt: null,
  internalFactReceipt: {},
};

assert.equal(publishingSomeDraftQueuedForApproval(draft), true);

const key = editorialQueueItemKey('some-utkast', draftId);
assert.equal(key, `some-utkast:${draftId}`);

console.log('lib/admin/redaksjonspult/fetch-queue-publishing.test.ts: ok');
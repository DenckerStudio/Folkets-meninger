import assert from 'node:assert/strict';
import { editorialFactReceiptReadinessFromInternal } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import { editorialQueueItemKey } from '@/lib/admin/redaksjonspult/types';
import {
  publishingNewsletterDraftInGodkjenningQueue,
  publishingNewsletterDraftQueuedForApproval,
  publishingSomeDraftInGodkjenningQueue,
  publishingSomeDraftQueuedForApproval,
} from '@/lib/admin/publishing-studio/workflow-patch';

const draftId = '22222222-2222-4222-8222-222222222222';
const someDraft = {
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
  internalFactReceipt: {
    schema: 'fm-admin-editorial-insight-fact-receipt-v1',
    summary: 'Kort fact receipt',
    sources: [{ label: 'FM', url: 'https://www.folkets-meninger.no/blogg/eksempel' }],
  },
};

assert.equal(publishingSomeDraftQueuedForApproval(someDraft), true);
assert.equal(publishingSomeDraftInGodkjenningQueue(someDraft), false);
assert.equal(
  publishingSomeDraftInGodkjenningQueue({ workflowStatus: 'til_godkjenning', postizDraftRef: null }),
  true,
);

const key = editorialQueueItemKey('some-utkast', draftId);
assert.equal(key, `some-utkast:${draftId}`);

assert.equal(
  editorialFactReceiptReadinessFromInternal(someDraft.internalFactReceipt, 0),
  'klar',
);

assert.equal(
  publishingSomeDraftQueuedForApproval({
    workflowStatus: 'scheduled',
    autoSourceKind: 'editorial_insight',
    generationFingerprint: 'fp',
  }),
  true,
);

assert.equal(
  publishingNewsletterDraftQueuedForApproval({
    workflowStatus: 'scheduled',
    bodyHtml: '<p>Uke</p>',
    weeklySources: { items: [] },
  }),
  true,
);

assert.equal(
  publishingNewsletterDraftInGodkjenningQueue({
    workflowStatus: 'til_godkjenning',
    listmonkCampaignRef: null,
  }),
  true,
);

assert.equal(
  publishingNewsletterDraftQueuedForApproval({
    workflowStatus: 'godkjent',
    bodyHtml: '<p>Uke</p>',
    weeklySources: null,
  }),
  false,
);

const newsletterReceipt = editorialFactReceiptReadinessFromInternal(
  {
    schema: 'fm-publishing-newsletter-fact-receipt-v1',
    summary: 'Ukentlig',
    sources: [{ label: 'Artikkel', url: 'https://www.folkets-meninger.no/blogg/a' }],
  },
  2,
);
assert.equal(newsletterReceipt, 'klar');

assert.equal(
  publishingSomeDraftQueuedForApproval({
    ...someDraft,
    workflowStatus: 'scheduled',
    postizDraftRef: 'postiz-existing',
  }),
  false,
);

console.log('lib/admin/redaksjonspult/fetch-queue-publishing.test.ts: ok');
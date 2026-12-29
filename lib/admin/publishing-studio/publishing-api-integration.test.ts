import assert from 'node:assert/strict';
import {
  handleNewsletterDraftsPost,
  handleNewsletterDraftPatch,
  handleSomeDraftPatch,
  handleSomeDraftPostizPlanPost,
  handleWeeklyNewsletterListmonkPost,
  type PublishingStudioApiDeps,
} from '@/lib/admin/publishing-studio/api';
import type { NewsletterDraftRow, SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { newsletterDraftCreateSchema, someDraftCreateSchema } from '@/lib/admin/publishing-studio/schemas';
import {
  newsletterPatchTouchesContent,
  resolvePublishingWorkflowPatch,
  somePatchTouchesContent,
} from '@/lib/admin/publishing-studio/workflow-patch';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';

const someRow = (
  overrides: Partial<SomeDraftRow> & Pick<SomeDraftRow, 'id' | 'workflowStatus'>,
): SomeDraftRow => ({
  channel: 'x',
  bodyText: 'Tekst.',
  linkUrl: null,
  hashtags: [],
  relatedKind: null,
  relatedId: null,
  relatedTitle: null,
  scheduledAt: null,
  postizDraftRef: null,
  generationFingerprint: null,
  autoSourceKind: null,
  internalFactReceipt: {},
  caseKey: null,
  threadParts: [],
  qualityGate: {},
  updatedAt: '2026-12-27T12:00:00.000Z',
  createdAt: '2026-12-27T12:00:00.000Z',
  ...overrides,
});

const newsletterRow = (
  overrides: Partial<NewsletterDraftRow> & Pick<NewsletterDraftRow, 'id' | 'workflowStatus'>,
): NewsletterDraftRow => ({
  draftName: '',
  subject: 'Emne',
  preheader: 'Forhånd',
  introText: '',
  bodyHtml: '<p>Hei verden med nok tegn til Listmonk-test.</p>',
  weeklySources: null,
  items: [],
  scheduledAt: null,
  listmonkCampaignRef: null,
  generationFingerprint: null,
  internalFactReceipt: {},
  updatedAt: '2026-12-27T12:00:00.000Z',
  createdAt: '2026-12-27T12:00:00.000Z',
  ...overrides,
});

let someStore = someRow({ id: 's1', workflowStatus: 'til_godkjenning' });
let newsletterStore = newsletterRow({ id: 'n1', workflowStatus: 'draft' });

const deps: PublishingStudioApiDeps = {
  requireAdmin: async () => ({ ok: true as const, userId: 'user-1' }),
  serviceRoleConfigured: () => true,
  capabilities: () => ({
    some: { postizSyncAvailable: true, postizAdminUrl: null, channels: ['x', 'bluesky'] },
    newsletter: { listmonkSyncAvailable: true, listmonkAdminUrl: null },
    storageReady: true,
  }),
  listSome: async () => ({ drafts: [someStore], tableMissing: false }),
  getSome: async (id) => ({
    draft: id === someStore.id ? someStore : null,
    tableMissing: false,
  }),
  createSome: async (input, userId) => {
    someStore = someRow({
      id: 's-new',
      workflowStatus: input.workflow_status as SomeDraftRow['workflowStatus'],
      bodyText: String(input.body_text ?? ''),
    });
    return { draft: someStore, tableMissing: false };
  },
  updateSome: async (id, patch, _userId, options) => {
    if (id !== someStore.id) return { draft: null, tableMissing: false, error: ' ikke funnet' };
    const resolved = resolvePublishingWorkflowPatch({
      existing: someStore.workflowStatus,
      patch,
      touchesContent: somePatchTouchesContent(patch),
      allowPostizInternalSync: options?.allowPostizInternalSync,
    });
    if (!resolved.ok) return { draft: null, tableMissing: false, error: resolved.error };
    const next = { ...someStore };
    next.workflowStatus = resolved.workflowStatus;
    if (patch.body_text) next.bodyText = String(patch.body_text);
    if (patch.scheduled_at !== undefined) {
      next.scheduledAt = typeof patch.scheduled_at === 'string' ? patch.scheduled_at : null;
    }
    someStore = next;
    return { draft: someStore, tableMissing: false };
  },
  listNewsletter: async () => ({ drafts: [newsletterStore], tableMissing: false }),
  getNewsletter: async (id) => ({
    draft: id === newsletterStore.id ? newsletterStore : null,
    tableMissing: false,
  }),
  createNewsletter: async (input, userId) => {
    newsletterStore = newsletterRow({
      id: 'n-new',
      workflowStatus: input.workflow_status as NewsletterDraftRow['workflowStatus'],
      subject: String(input.subject ?? ''),
      bodyHtml: String(input.body_html ?? ''),
    });
    return { draft: newsletterStore, tableMissing: false };
  },
  updateNewsletter: async (id, patch) => {
    if (id !== newsletterStore.id) return { draft: null, tableMissing: false, error: ' ikke funnet' };
    const resolved = resolvePublishingWorkflowPatch({
      existing: newsletterStore.workflowStatus,
      patch,
      touchesContent: newsletterPatchTouchesContent(patch),
    });
    if (!resolved.ok) return { draft: null, tableMissing: false, error: resolved.error };
    const next = { ...newsletterStore };
    next.workflowStatus = resolved.workflowStatus;
    if (patch.body_html) next.bodyHtml = String(patch.body_html);
    if (patch.listmonk_campaign_ref) next.listmonkCampaignRef = String(patch.listmonk_campaign_ref);
    newsletterStore = next;
    return { draft: newsletterStore, tableMissing: false };
  },
};

const weeklyPayload = {
  subject: 'Ukens test',
  preheader: 'Kort',
  intro_text: 'Kort',
  body_html: '<section><p>Minimum HTML-lengde for lagring i testene.</p></section>',
  weekly_sources: { generatedAt: '2026-12-27', windowLabel: 'uke 52' },
  items: [
    {
      id: 'weekly-html',
      kind: 'custom' as const,
      title: 'Ukens test',
      url: `${PUBLIC_APP_URL.replace(/\/$/, '')}${routes.blogg}`,
    },
  ],
};

async function run() {
assert.equal(newsletterDraftCreateSchema.safeParse(weeklyPayload).success, true);
assert.equal(someDraftCreateSchema.safeParse({ channel: 'x', workflow_status: 'godkjent' }).success, false);

const created = await handleNewsletterDraftsPost(
  new Request('http://localhost', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(weeklyPayload),
  }),
  deps,
);
assert.equal(created.status, 201);

someStore = someRow({ id: 's1', workflowStatus: 'draft' });
const godkjentBlocked = await handleSomeDraftPatch(
  's1',
  new Request('http://localhost', {
    method: 'PATCH',
    body: JSON.stringify({ workflow_status: 'godkjent' }),
  }),
  deps,
);
assert.equal(godkjentBlocked.status, 409);

someStore = someRow({ id: 's1', workflowStatus: 'godkjent', bodyText: 'Før' });
const editApproved = await handleSomeDraftPatch(
  's1',
  new Request('http://localhost', {
    method: 'PATCH',
    body: JSON.stringify({ body_text: 'Etter' }),
  }),
  deps,
);
assert.equal(editApproved.status, 200);
assert.equal(someStore.workflowStatus, 'draft');

someStore = someRow({ id: 's1', workflowStatus: 'godkjent' });
const reschedule = await handleSomeDraftPatch(
  's1',
  new Request('http://localhost', {
    method: 'PATCH',
    body: JSON.stringify({ scheduled_at: '2027-06-01T07:00:00.000Z' }),
  }),
  deps,
);
assert.equal(reschedule.status, 200);
assert.equal(someStore.workflowStatus, 'godkjent');

const schedulePostiz = await handleSomeDraftPostizPlanPost(
  's1',
  new Request('http://localhost', {
    method: 'POST',
    body: JSON.stringify({ mode: 'schedule' }),
  }),
  deps,
);
assert.equal(schedulePostiz.status, 400);

const listmonkBadBody = await handleWeeklyNewsletterListmonkPost(
  new Request('http://localhost', {
    method: 'POST',
    body: JSON.stringify({ name: 'x', subject: 'hack', body: '<p>h</p>' }),
  }),
  deps,
);
assert.equal(listmonkBadBody.status, 400);

const listmonkNewsletterId = '33333333-3333-4333-8333-333333333333';
newsletterStore = newsletterRow({ id: listmonkNewsletterId, workflowStatus: 'til_godkjenning' });
const listmonkUnapproved = await handleWeeklyNewsletterListmonkPost(
  new Request('http://localhost', {
    method: 'POST',
    body: JSON.stringify({ newsletter_draft_id: listmonkNewsletterId }),
  }),
  deps,
);
assert.equal(listmonkUnapproved.status, 409);

someStore = someRow({ id: 's1', workflowStatus: 'godkjent' });
const postizSpoof = await handleSomeDraftPatch(
  's1',
  new Request('http://localhost', {
    method: 'PATCH',
    body: JSON.stringify({
      postiz_draft_ref: 'postiz-1',
      link_url: 'https://folkets-meninger.no/s/abc',
    }),
  }),
  deps,
);
assert.equal(postizSpoof.status, 200);
assert.equal(someStore.workflowStatus, 'draft');

console.log('lib/admin/publishing-studio/publishing-api-integration.test.ts: ok');
}

void run();
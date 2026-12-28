export const E2E_FLOW_NEWSLETTER_ID = '33333333-3333-4333-8333-333333333333';

export type E2eFlowNewsletterWorkflowStatus = 'draft' | 'til_godkjenning' | 'godkjent';

type E2eFlowNewsletterDraft = {
  id: string;
  workflowStatus: E2eFlowNewsletterWorkflowStatus;
  subject: string;
  preheader: string;
  introText: string;
  bodyHtml: string;
  weeklySources: unknown;
};

const drafts = new Map<string, E2eFlowNewsletterDraft>();

function defaultDraft(): E2eFlowNewsletterDraft {
  return {
    id: E2E_FLOW_NEWSLETTER_ID,
    workflowStatus: 'draft',
    subject: 'Ukens oppdatering — E2E',
    preheader: 'Kort forhåndstekst',
    introText: '',
    bodyHtml: '<p>E2E nyhetsbrev HTML med tilstrekkelig lengde.</p>',
    weeklySources: null,
  };
}

export function getE2eFlowNewsletterDraft(id: string): E2eFlowNewsletterDraft {
  const existing = drafts.get(id);
  if (existing) return existing;
  const seeded = { ...defaultDraft(), id };
  drafts.set(id, seeded);
  return seeded;
}

export function applyE2eFlowNewsletterPost(body: { subject?: string; body_html?: string }): E2eFlowNewsletterDraft {
  const draft = getE2eFlowNewsletterDraft(E2E_FLOW_NEWSLETTER_ID);
  if (body.subject) draft.subject = body.subject;
  if (body.body_html) draft.bodyHtml = body.body_html;
  drafts.set(draft.id, draft);
  return draft;
}

export function applyE2eFlowNewsletterPatch(
  id: string,
  workflowStatus?: E2eFlowNewsletterWorkflowStatus,
): E2eFlowNewsletterDraft {
  const draft = getE2eFlowNewsletterDraft(id);
  if (workflowStatus) draft.workflowStatus = workflowStatus;
  drafts.set(id, draft);
  return draft;
}

export function e2eFlowNewsletterDraftJson(draft: E2eFlowNewsletterDraft, updatedAt: string) {
  return {
    id: draft.id,
    workflowStatus: draft.workflowStatus,
    subject: draft.subject,
    preheader: draft.preheader,
    introText: draft.introText,
    bodyHtml: draft.bodyHtml,
    weeklySources: draft.weeklySources,
    items: [] as unknown[],
    scheduledAt: null,
    listmonkCampaignRef: null,
    updatedAt,
    createdAt: '2026-12-27T12:00:00.000Z',
  };
}
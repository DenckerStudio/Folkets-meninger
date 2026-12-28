import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';

export const dynamic = 'force-dynamic';

const E2E_NEWSLETTER_ID = '33333333-3333-4333-8333-333333333333';

let storedDraft: {
  id: string;
  workflowStatus: 'draft' | 'til_godkjenning' | 'godkjent';
  bodyHtml: string;
  subject: string;
} = {
  id: E2E_NEWSLETTER_ID,
  workflowStatus: 'draft',
  bodyHtml: '<p>E2E nyhetsbrev HTML med tilstrekkelig lengde.</p>',
  subject: 'Ukens oppdatering — E2E',
};

export async function POST(request: Request) {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;

  try {
    const json = (await request.json()) as { subject?: string; body_html?: string };
    if (json.subject) storedDraft.subject = json.subject;
    if (json.body_html) storedDraft.bodyHtml = json.body_html;
  } catch {
    // behold standard
  }

  return NextResponse.json({
    draft: {
      id: storedDraft.id,
      workflowStatus: storedDraft.workflowStatus,
      subject: storedDraft.subject,
      preheader: 'Kort forhåndstekst',
      introText: '',
      bodyHtml: storedDraft.bodyHtml,
      weeklySources: null,
      items: [],
      scheduledAt: null,
      listmonkCampaignRef: null,
      updatedAt: '2026-12-27T12:00:00.000Z',
      createdAt: '2026-12-27T12:00:00.000Z',
    },
  });
}
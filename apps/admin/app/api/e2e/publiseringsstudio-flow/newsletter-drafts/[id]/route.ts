import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;
  const { id } = await context.params;

  return NextResponse.json({
    draft: {
      id,
      workflowStatus: 'til_godkjenning',
      subject: 'Ukens oppdatering — E2E',
      preheader: 'Kort forhåndstekst',
      introText: '',
      bodyHtml: '<p>E2E nyhetsbrev HTML med tilstrekkelig lengde.</p>',
      weeklySources: null,
      items: [],
      scheduledAt: null,
      listmonkCampaignRef: null,
      updatedAt: '2026-12-27T12:00:00.000Z',
      createdAt: '2026-12-27T12:00:00.000Z',
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;
  const { id } = await context.params;

  let workflowStatus: 'draft' | 'til_godkjenning' | 'godkjent' = 'til_godkjenning';
  try {
    const json = (await request.json()) as { workflow_status?: string };
    if (json.workflow_status === 'godkjent') workflowStatus = 'godkjent';
    if (json.workflow_status === 'draft') workflowStatus = 'draft';
    if (json.workflow_status === 'til_godkjenning') workflowStatus = 'til_godkjenning';
  } catch {
    // default til_godkjenning
  }

  return NextResponse.json({
    draft: {
      id,
      workflowStatus,
      subject: 'Ukens oppdatering — E2E',
      preheader: 'Kort forhåndstekst',
      introText: '',
      bodyHtml: '<p>E2E nyhetsbrev HTML med tilstrekkelig lengde.</p>',
      weeklySources: null,
      items: [],
      scheduledAt: null,
      listmonkCampaignRef: null,
      updatedAt: '2026-12-27T12:01:00.000Z',
      createdAt: '2026-12-27T12:00:00.000Z',
    },
  });
}
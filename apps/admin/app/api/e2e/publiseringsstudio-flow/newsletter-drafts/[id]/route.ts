import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';

export const dynamic = 'force-dynamic';

export async function PATCH(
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
      items: [],
      scheduledAt: null,
      listmonkCampaignRef: null,
      updatedAt: '2026-12-27T12:01:00.000Z',
      createdAt: '2026-12-27T12:00:00.000Z',
    },
  });
}
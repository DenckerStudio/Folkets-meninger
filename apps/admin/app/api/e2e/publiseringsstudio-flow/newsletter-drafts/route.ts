import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';

export const dynamic = 'force-dynamic';

export async function POST() {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;

  return NextResponse.json({
    draft: {
      id: '33333333-3333-4333-8333-333333333333',
      workflowStatus: 'draft',
      subject: 'Ukens oppdatering — E2E',
      preheader: 'Kort forhåndstekst',
      introText: '',
      items: [],
      scheduledAt: null,
      listmonkCampaignRef: null,
      updatedAt: '2026-12-27T12:00:00.000Z',
      createdAt: '2026-12-27T12:00:00.000Z',
    },
  });
}
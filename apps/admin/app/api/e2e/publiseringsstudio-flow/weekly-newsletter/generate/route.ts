import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';

export const dynamic = 'force-dynamic';

export async function POST() {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;

  return NextResponse.json({
    draft: {
      subject: 'Ukens oppdatering — E2E',
      preheader: 'Kort forhåndstekst for test',
      html: '<h1>Hei fra E2E</h1><p>Dette er et ukentlig utkast fra fast mal.</p>',
      sources: {
        searchInsight: { whySource: 'deterministic' },
      },
    },
  });
}
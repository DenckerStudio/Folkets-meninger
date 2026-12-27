import { NextResponse } from 'next/server';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import { e2eListAiSummaries } from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  return NextResponse.json({ summaries: e2eListAiSummaries() });
}
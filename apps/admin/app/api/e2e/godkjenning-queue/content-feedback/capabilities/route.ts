import { NextResponse } from 'next/server';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  return NextResponse.json({ regeneration_on_reject: true });
}
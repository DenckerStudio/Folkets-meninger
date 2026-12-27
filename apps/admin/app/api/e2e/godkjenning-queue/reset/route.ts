import { NextResponse } from 'next/server';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import { resetGodkjenningE2eStore } from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

export async function POST() {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  resetGodkjenningE2eStore();
  return NextResponse.json({ ok: true });
}
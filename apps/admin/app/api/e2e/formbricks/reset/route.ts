import { NextResponse } from 'next/server';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import { resetFormbricksE2ePollStore } from '@/lib/admin/formbricks/e2e-poll-suggestion-store';

export const dynamic = 'force-dynamic';

export async function POST() {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;
  resetFormbricksE2ePollStore();
  return NextResponse.json({ ok: true });
}
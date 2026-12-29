import { NextResponse } from 'next/server';
import { requireE2eModernization4aApi } from '@/lib/admin/modernization-4a/e2e-api-guard';
import { e2eResetSakPoll4a } from '@/lib/admin/sak-poll/e2e-fixtures';

export const dynamic = 'force-dynamic';

export async function POST() {
  const guard = requireE2eModernization4aApi();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  e2eResetSakPoll4a();
  return NextResponse.json({ ok: true });
}
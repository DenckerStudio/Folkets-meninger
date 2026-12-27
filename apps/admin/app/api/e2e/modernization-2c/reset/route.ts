import { NextResponse } from 'next/server';
import { e2eResetInsightDrafts } from '@/lib/admin/editorial-insight/e2e-draft-store';
import { e2eResetCalendarSchedules } from '@/lib/admin/redaksjonell-kalender/e2e-calendar-store';
import { requireE2eModernization2cApi } from '@/lib/admin/modernization-2c/e2e-api-guard';

export const dynamic = 'force-dynamic';

export async function POST() {
  const guard = requireE2eModernization2cApi();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  e2eResetInsightDrafts();
  e2eResetCalendarSchedules();
  return NextResponse.json({ ok: true });
}
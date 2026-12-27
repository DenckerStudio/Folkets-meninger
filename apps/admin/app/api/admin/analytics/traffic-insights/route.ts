import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { isAdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { loadAdminTrafficInsights } from '@/lib/admin/analytics/traffic-insights';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const rawDays = Number(url.searchParams.get('days') ?? '30');
  const periodDays = isAdminStatsPeriodDays(rawDays) ? rawDays : 30;

  const result = await loadAdminTrafficInsights(periodDays);
  return NextResponse.json(result);
}
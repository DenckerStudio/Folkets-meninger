import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { adminLoadErrorJson, logPostgrestError } from '@/lib/admin/postgrest-error';
import { isAdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { loadAdminPlatformMetrics } from '@/lib/admin/analytics/platform-metrics';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const rawDays = Number(url.searchParams.get('days') ?? '30');
  const periodDays = isAdminStatsPeriodDays(rawDays) ? rawDays : 30;

  try {
    const metrics = await loadAdminPlatformMetrics(auth.userId, periodDays);
    return NextResponse.json(metrics);
  } catch (err) {
    logPostgrestError('[admin/analytics/platform]', err);
    return NextResponse.json(
      adminLoadErrorJson('Kunne ikke laste plattformtall', err),
      { status: 500 },
    );
  }
}
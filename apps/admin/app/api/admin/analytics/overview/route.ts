import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadAdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import {
  isAdminStatsPeriodDays,
  type AdminStatsPeriodDays,
} from '@/lib/admin/analytics/period-trend';
import { adminLoadErrorJson, logPostgrestError } from '@/lib/admin/postgrest-error';

export const dynamic = 'force-dynamic';

function parsePeriodDays(raw: string | null): AdminStatsPeriodDays {
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  if (isAdminStatsPeriodDays(parsed)) return parsed;
  return 30;
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const periodDays = parsePeriodDays(new URL(request.url).searchParams.get('days'));

  try {
    const overview = await loadAdminAnalyticsOverview(auth.userId, periodDays);
    return NextResponse.json(overview);
  } catch (err) {
    logPostgrestError('[admin/analytics/overview]', err);
    return NextResponse.json(
      adminLoadErrorJson('Kunne ikke laste statistikk', err),
      { status: 500 },
    );
  }
}

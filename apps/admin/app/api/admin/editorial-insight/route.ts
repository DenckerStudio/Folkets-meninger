import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadEditorialInsightPayload } from '@/lib/admin/editorial-insight/load-insight-data';
import { parseEditorialInsightPeriodDays } from '@/lib/admin/editorial-insight/period';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const periodDays = parseEditorialInsightPeriodDays(searchParams.get('period'));

  try {
    const payload = await loadEditorialInsightPayload({
      adminUserId: auth.userId,
      periodDays,
    });
    return NextResponse.json(payload);
  } catch (error) {
    console.error('[admin/editorial-insight]', error);
    return NextResponse.json(
      { error: 'Kunne ikke laste redaksjonsinnsikt.' },
      { status: 500 },
    );
  }
}
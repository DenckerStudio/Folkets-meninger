import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { adminLoadErrorJson, logPostgrestError } from '@/lib/admin/postgrest-error';
import { loadAdminRecommendations } from '@/lib/admin/analytics/recommendations';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await loadAdminRecommendations(auth.userId);
    return NextResponse.json(result);
  } catch (err) {
    logPostgrestError('[admin/analytics/recommendations]', err);
    return NextResponse.json(
      adminLoadErrorJson('Kunne ikke laste anbefalinger', err),
      { status: 500 },
    );
  }
}
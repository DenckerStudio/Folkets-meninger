import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadAdminUnlighthouseSummary } from '@/lib/admin/analytics/unlighthouse-summary';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const result = await loadAdminUnlighthouseSummary();
  return NextResponse.json(result);
}
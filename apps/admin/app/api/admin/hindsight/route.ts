import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadHindsightOverview } from '@/lib/admin/hindsight/hindsight-admin-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const result = await loadHindsightOverview();
  return NextResponse.json(result);
}
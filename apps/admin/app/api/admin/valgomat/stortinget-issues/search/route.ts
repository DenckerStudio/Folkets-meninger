import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { searchStortingetIssuesForPastanderAdmin } from '@/lib/valgomat/party-positions/pastander-admin-service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const q = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (q.length < 2) {
    return NextResponse.json({ items: [] });
  }

  const items = await searchStortingetIssuesForPastanderAdmin(q);
  return NextResponse.json({ items });
}
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadDatakilderIndeksMeilisearchOverview } from '@/lib/admin/datakilder-indeks/meilisearch-overview';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const payload = await loadDatakilderIndeksMeilisearchOverview();
  return NextResponse.json(payload);
}
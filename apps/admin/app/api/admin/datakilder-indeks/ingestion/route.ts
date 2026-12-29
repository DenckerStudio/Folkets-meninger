import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadDatakilderIndeksIngestionHealth } from '@/lib/admin/datakilder-indeks/ingestion-health';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const payload = await loadDatakilderIndeksIngestionHealth();
  return NextResponse.json(payload);
}
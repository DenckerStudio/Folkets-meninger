import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadDriftBeszelPayload } from '@/lib/admin/drift/beszel-systems';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const payload = await loadDriftBeszelPayload();
  return NextResponse.json(payload);
}
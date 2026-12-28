import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadDriftN8nAutomations } from '@/lib/admin/drift/n8n-folkets';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const payload = await loadDriftN8nAutomations();
  return NextResponse.json(payload);
}
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadDriftUptimeMonitors } from '@/lib/admin/drift/uptime-monitors';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const payload = await loadDriftUptimeMonitors();
  return NextResponse.json(payload);
}
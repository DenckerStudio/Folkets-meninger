import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadDriftLocalAiStatus } from '@/lib/admin/drift/local-ai-status';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const payload = await loadDriftLocalAiStatus();
  return NextResponse.json(payload);
}
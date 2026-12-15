import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { listAdminPollThresholdCandidates } from '@/lib/admin/poll-threshold/service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const candidates = await listAdminPollThresholdCandidates();
  return NextResponse.json({ candidates });
}
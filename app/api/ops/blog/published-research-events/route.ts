import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { listPublishedResearchEvents } from '@/lib/blog/published-research-events';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) return cronAuthResponse(auth);
  const result = await listPublishedResearchEvents();
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, {
      status: result.status, headers: { 'Cache-Control': 'private, no-store' },
    });
  }
  return NextResponse.json({ docs: result.docs }, { headers: { 'Cache-Control': 'private, no-store' } });
}

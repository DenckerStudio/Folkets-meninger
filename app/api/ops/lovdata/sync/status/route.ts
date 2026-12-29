import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { readLovdataSyncJob } from '@/lib/lovdata/sync-job-state';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }
  const job = await readLovdataSyncJob();
  return NextResponse.json(job);
}
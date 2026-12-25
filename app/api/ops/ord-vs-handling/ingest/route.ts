import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { handleOrdVsHandlingIngestPost } from '@/lib/admin/ord-vs-handling/api';
import { verifyOpsSecret } from '@/lib/ops-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const result = await handleOrdVsHandlingIngestPost(request);
  return NextResponse.json(result.body, { status: result.status });
}
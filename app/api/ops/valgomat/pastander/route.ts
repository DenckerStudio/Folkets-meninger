import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { listActiveValgomatPastanderForIssue } from '@/lib/valgomat/party-positions/service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const { searchParams } = new URL(request.url);
  const stortingetIssueId = searchParams.get('stortinget_issue_id')?.trim() ?? '';

  const result = await listActiveValgomatPastanderForIssue(stortingetIssueId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ items: result.items });
}
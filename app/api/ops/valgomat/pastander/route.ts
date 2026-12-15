import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { parseValgomatPastanderOpsListQuery } from '@/lib/valgomat/party-positions/pastander-ops-schema';
import { listValgomatPastanderForOps } from '@/lib/valgomat/party-positions/service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const { searchParams } = new URL(request.url);
  const parsed = parseValgomatPastanderOpsListQuery({
    stortinget_issue_id: searchParams.get('stortinget_issue_id') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
    offset: searchParams.get('offset') ?? undefined,
  });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = await listValgomatPastanderForOps(parsed.input);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const { items, total, limit, offset } = result.payload;
  if (parsed.input.stortinget_issue_id) {
    return NextResponse.json({ items });
  }

  return NextResponse.json({ items, total, limit, offset });
}
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { parseValgomatPartyPositionListQuery } from '@/lib/valgomat/party-positions/admin-schema';
import { listValgomatPartyPositionsForAdmin } from '@/lib/valgomat/party-positions/admin-service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const raw: Record<string, string | undefined> = {
    status: url.searchParams.get('status') ?? undefined,
    parti_id: url.searchParams.get('parti_id') ?? undefined,
    q: url.searchParams.get('q') ?? undefined,
    limit: url.searchParams.get('limit') ?? undefined,
  };

  const parsed = parseValgomatPartyPositionListQuery(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = await listValgomatPartyPositionsForAdmin(parsed.input);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.payload);
}
import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { parseValgomatPartyPositionsBatchBody } from '@/lib/valgomat/party-positions/ops-schema';
import { ingestValgomatPartyPositionsBatch } from '@/lib/valgomat/party-positions/service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseValgomatPartyPositionsBatchBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const results = await ingestValgomatPartyPositionsBatch(parsed.input.items);

  return NextResponse.json({ results });
}
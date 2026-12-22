import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { listPartyPromises, parsePartyPromiseListSearchParams } from '@/lib/party-promises/service';
import { verifyOpsSecret } from '@/lib/ops-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const url = new URL(request.url);
  const params = parsePartyPromiseListSearchParams(url.searchParams);
  if (!params.ok) {
    return NextResponse.json({ error: params.error }, { status: 400 });
  }

  try {
    const promises = await listPartyPromises({
      party_code: params.party_code,
      period: params.period,
      q: params.q,
      limit: params.limit,
    });
    return NextResponse.json({ ok: true, promises, count: promises.length });
  } catch (error) {
    console.error('[ops/promises]', error);
    return NextResponse.json(
      { ok: false, error: 'Uventet serverfeil ved henting av partiløfter' },
      { status: 500 },
    );
  }
}
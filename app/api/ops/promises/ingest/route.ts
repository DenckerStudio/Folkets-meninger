import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { parsePartyPromisesIngestBody } from '@/lib/party-promises/ops-schema';
import { ingestPartyPromises } from '@/lib/party-promises/service';
import { verifyOpsSecret } from '@/lib/ops-auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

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

  const parsed = parsePartyPromisesIngestBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await ingestPartyPromises(parsed.input.promises);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({
      ok: true,
      inserted_or_updated: result.inserted_or_updated,
      total: result.total,
    });
  } catch (error) {
    console.error('[ops/promises/ingest]', error);
    return NextResponse.json(
      { ok: false, error: 'Uventet serverfeil ved lagring av partiløfter' },
      { status: 500 },
    );
  }
}
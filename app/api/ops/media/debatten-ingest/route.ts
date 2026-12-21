import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { parseDebattenIngestBody } from '@/lib/media/debatten-ingest/ops-schema';
import { ingestDebattenAppearances } from '@/lib/media/debatten-ingest/service';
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

  const parsed = parseDebattenIngestBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await ingestDebattenAppearances({
      appearances: parsed.input.appearances,
      signal: parsed.input.signal,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({
      ok: true,
      upserted: result.upserted,
      skipped: result.skipped,
      signal_upserted: result.signal_upserted,
    });
  } catch (error) {
    console.error('[ops/media/debatten-ingest]', error);
    return NextResponse.json(
      { ok: false, error: 'Uventet serverfeil ved lagring av medieopptredener' },
      { status: 500 },
    );
  }
}
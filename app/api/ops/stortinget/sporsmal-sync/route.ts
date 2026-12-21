import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { parseStortingetSporsmalSyncBody } from '@/lib/stortinget-sporsmal/ops-schema';
import { upsertStortingetSporsmalBatch } from '@/lib/stortinget-sporsmal/sync-service';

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

  const parsed = parseStortingetSporsmalSyncBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await upsertStortingetSporsmalBatch(parsed.input.items);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({
      ok: true,
      upserted: result.upserted,
      skipped: result.skipped,
    });
  } catch (error) {
    console.error('[ops/stortinget/sporsmal-sync]', error);
    return NextResponse.json(
      { ok: false, error: 'Uventet serverfeil ved lagring av spørsmål' },
      { status: 500 },
    );
  }
}
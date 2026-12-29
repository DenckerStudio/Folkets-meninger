import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { syncLovdataArchives } from '@/lib/lovdata/sync-archives';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  let body: Record<string, unknown> = {};
  try {
    const text = await request.text();
    if (text.trim()) body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const force = body.force === true;
  try {
    const result = await syncLovdataArchives({ force });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Lovdata-synk feilet';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
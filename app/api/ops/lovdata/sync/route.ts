import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { startLovdataSyncInBackground } from '@/lib/lovdata/run-sync-background';
import { readLovdataSyncJob } from '@/lib/lovdata/sync-job-state';

export const dynamic = 'force-dynamic';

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
  const started = await startLovdataSyncInBackground({ force });
  if (started === 'already_running') {
    const job = await readLovdataSyncJob();
    return NextResponse.json(
      { ok: false, error: 'Synk kjører allerede', job },
      { status: 409 },
    );
  }
  const job = await readLovdataSyncJob();
  return NextResponse.json({ ok: true, accepted: true, job }, { status: 202 });
}
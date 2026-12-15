import { NextResponse } from 'next/server';
import { cronAuthResponse, verifyCronAuth } from '@/lib/cron-auth';
import { runPollThresholdCheck } from '@/lib/polls/threshold/run';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = verifyCronAuth(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  try {
    const origin = new URL(request.url).origin;
    const result = await runPollThresholdCheck({ origin });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error('poll-threshold cron', error);
    return NextResponse.json({ ok: false, error: 'Cron feilet' }, { status: 500 });
  }
}
import { NextResponse } from 'next/server';
import { cronAuthResponse, verifyCronAuth } from '@/lib/cron-auth';
import { runWakeupReportCheck } from '@/lib/research/wakeup-reports/run';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = verifyCronAuth(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  try {
    const result = await runWakeupReportCheck();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error('wakeup-report cron', error);
    return NextResponse.json({ ok: false, error: 'Cron feilet' }, { status: 500 });
  }
}
import { NextResponse } from 'next/server';
import { cronAuthResponse, verifyCronAuth } from '@/lib/cron-auth';
import { purgeFormbricksResponsesOlderThanTwelveMonths } from '@/lib/formbricks/purge-responses.server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = verifyCronAuth(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get('dryRun') === '1';

  try {
    const result = await purgeFormbricksResponsesOlderThanTwelveMonths({ dryRun });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error('formbricks-purge-responses cron', error);
    return NextResponse.json({ ok: false, error: 'Cron feilet' }, { status: 500 });
  }
}
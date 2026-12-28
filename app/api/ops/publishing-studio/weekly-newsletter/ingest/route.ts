import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { handleWeeklyNewsletterOpsIngestPost } from '@/lib/admin/publishing-studio/weekly-newsletter/ops-ingest';
import { verifyOpsSecret } from '@/lib/ops-auth';

export const dynamic = 'force-dynamic';

/**
 * n8n → fm-web: ukentlig generert nyhetsbrev til utkastkø (til_godkjenning).
 *
 * Auth: `x-cron-secret: $CRON_SECRET`. Sender ikke til eksterne utsendelsestjenester.
 * Idempotent per `week_key` (lagres som generation_fingerprint).
 */
export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const result = await handleWeeklyNewsletterOpsIngestPost(request);
  return NextResponse.json(result.body, { status: result.status });
}
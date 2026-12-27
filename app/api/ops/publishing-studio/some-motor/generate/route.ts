import { after, NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { handleSomeMotorOpsGeneratePost } from '@/lib/admin/publishing-studio/some-motor/ops-generate';
import { verifyOpsSecret } from '@/lib/ops-auth';

export const dynamic = 'force-dynamic';

/**
 * n8n → fm-web: daglig SoMe-motor (kun lokale utkast i publishing_some_drafts).
 *
 * Auth: `x-cron-secret: $CRON_SECRET` (konstant-tid, avviser uten/feil nøkkel).
 * Svar 202 umiddelbart; motoren kjører i bakgrunnen og er idempotent per fingerprint.
 */
export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const result = await handleSomeMotorOpsGeneratePost(request, { after });
  return NextResponse.json(result.body, { status: result.status });
}
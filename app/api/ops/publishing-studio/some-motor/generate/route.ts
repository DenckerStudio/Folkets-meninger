import { after, NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { handleSomeMotorOpsGeneratePost } from '@/lib/admin/publishing-studio/some-motor/ops-generate';
import { buildSomeMotorOpsStatusBody } from '@/lib/admin/publishing-studio/some-motor/ops-status';
import { verifyOpsSecret } from '@/lib/ops-auth';

export const dynamic = 'force-dynamic';

/**
 * n8n → fm-web: SoMe-motor (kun lokale utkast i publishing_some_drafts).
 *
 * Auth: `x-cron-secret: $CRON_SECRET` (konstant-tid, avviser uten/feil nøkkel).
 * Body (JSON): `scope` `all` | `blog` | `non_blog` (daglig: `non_blog`;
 * 30-min blogg: `blog` + valgfri `excludeBlogSlugs`). Ugyldig body → 400.
 * Svar 202 umiddelbart; motoren kjører i bakgrunnen og er idempotent per fingerprint.
 * `sync: true` + `dryRun: true` — ingen lagring; returnerer kandidater, tekst og skip-grunner (200).
 * GET — status for lås og siste fullførte bakgrunnskjøring i denne prosessen.
 */
export async function GET(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }
  return NextResponse.json(buildSomeMotorOpsStatusBody());
}

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const result = await handleSomeMotorOpsGeneratePost(request, { after });
  return NextResponse.json(result.body, { status: result.status });
}
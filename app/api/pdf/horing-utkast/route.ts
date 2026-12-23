import { NextResponse } from 'next/server';
import { generateDirectPdf } from '@/lib/pdf/generate-cached';
import { jsonPdfError } from '@/lib/pdf/response';
import { checkPdfExportRateLimit } from '@/lib/pdf/rate-limit';
import { resolveHoringUtkastPdf } from '@/lib/pdf/resolve-horing-utkast';
import { isGotenbergConfigured, PDF_UNAVAILABLE_MESSAGE } from '@/lib/pdf/config';
import { getUser } from '@/lib/supabase-server';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  formatDisplayName,
  userHasPublicIdentity,
} from '@/lib/identity/public-identity';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Body = {
  hearing_id?: string;
  body?: string;
  include_sender?: boolean;
};

export async function POST(request: Request) {
  const rateLimited = await checkPdfExportRateLimit(request, 'pdf-horing');
  if (rateLimited) return rateLimited;

  const user = await getUser();
  if (!user) {
    return jsonPdfError('Du må være innlogget for å laste ned PDF', 401);
  }

  const userRate = await checkRateLimit(`pdf-horing:user:${user.id}`, 8, 60_000);
  if (!userRate.ok) {
    return NextResponse.json(
      { error: 'For mange PDF-forespørsler. Prøv igjen om litt.' },
      { status: 429, headers: { 'Retry-After': String(userRate.retryAfterSeconds) } },
    );
  }

  if (!isGotenbergConfigured()) {
    return jsonPdfError(PDF_UNAVAILABLE_MESSAGE, 503);
  }

  let parsed: Body;
  try {
    parsed = (await request.json()) as Body;
  } catch {
    return jsonPdfError('Ugyldig forespørsel', 400);
  }

  const hearingId = typeof parsed.hearing_id === 'string' ? parsed.hearing_id : '';
  const body = typeof parsed.body === 'string' ? parsed.body : '';

  let senderName: string | null = null;
  if (parsed.include_sender && userHasPublicIdentity(user.user_metadata)) {
    const meta = user.user_metadata as { first_name?: string; last_name?: string };
    senderName = formatDisplayName(meta.first_name ?? '', meta.last_name ?? '');
  }

  const resolved = await resolveHoringUtkastPdf({
    hearingId,
    body,
    senderName,
  });
  if (!resolved.ok) {
    return jsonPdfError(resolved.error, resolved.status);
  }

  return generateDirectPdf({
    html: resolved.html,
    filename: resolved.filename,
  });
}
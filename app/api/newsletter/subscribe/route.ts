import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { getServiceSupabase } from '@/lib/supabase';
import { sendNewsletterConfirmationEmail } from '@/lib/email/nodemailer';
import { NEWSLETTER_SUBSCRIBE_OK_RESPONSE } from '@/lib/newsletter/constants';
import { prepareNewsletterSubscribe } from '@/lib/newsletter/service';
import {
  isValidNewsletterEmail,
  normalizeNewsletterEmail,
} from '@/lib/newsletter/validation';
import { requireCapTokenInBody } from '@/lib/cap';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const rate = await checkRateLimit(`newsletter:${trustedClientIp(request)}`, 5, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  if (typeof body.company === 'string' && body.company.trim()) {
    return NextResponse.json(NEWSLETTER_SUBSCRIBE_OK_RESPONSE);
  }

  const capBlock = await requireCapTokenInBody(body, 'newsletter');
  if (capBlock) {
    return capBlock;
  }

  const consent = body.consent === true || body.consent === 'true';
  if (!consent) {
    return NextResponse.json(
      { error: 'Du må samtykke til å motta nyhetsbrev på e-post.' },
      { status: 400 },
    );
  }

  const email = normalizeNewsletterEmail(
    typeof body.email === 'string' ? body.email : '',
  );
  if (!isValidNewsletterEmail(email)) {
    return NextResponse.json(
      { error: 'Oppgi en gyldig e-postadresse.' },
      { status: 400 },
    );
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: 'Påmelding er midlertidig utilgjengelig.' },
      { status: 503 },
    );
  }

  const service = getServiceSupabase();

  try {
    const emailPayload = await prepareNewsletterSubscribe(service, email);
    if (emailPayload) {
      const sent = await sendNewsletterConfirmationEmail(emailPayload);
      if (!sent) {
        console.warn('[newsletter] subscribe: e-post ikke sendt (SMTP)', email.slice(0, 3));
      }
    }
  } catch (err) {
    console.error(
      '[newsletter] subscribe failed',
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: 'Kunne ikke registrere påmeldingen. Prøv igjen senere.' },
      { status: 500 },
    );
  }

  return NextResponse.json(NEWSLETTER_SUBSCRIBE_OK_RESPONSE);
}
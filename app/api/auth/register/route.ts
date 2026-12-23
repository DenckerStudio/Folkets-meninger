import { NextResponse } from 'next/server';
import { requireCapTokenInBody } from '@/lib/cap';
import { checkRateLimit } from '@/lib/rate-limit';
import { getServiceSupabase } from '@/lib/supabase';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const ip = trustedClientIp(request);
  const ipRate = await checkRateLimit(`auth-register:ip:${ip}`, 8, 60_000);
  if (!ipRate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      {
        status: 429,
        headers: { 'Retry-After': String(ipRate.retryAfterSeconds) },
      },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const capBlock = await requireCapTokenInBody(body, 'signup');
  if (capBlock) {
    return capBlock;
  }

  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const firstName =
    typeof body.firstName === 'string' ? body.firstName.trim().slice(0, 80) : '';
  const lastName =
    typeof body.lastName === 'string' ? body.lastName.trim().slice(0, 80) : '';

  if (!email || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Oppgi en gyldig e-postadresse.' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Passordet må være minst 8 tegn.' }, { status: 400 });
  }
  if (firstName.length < 2 || lastName.length < 2) {
    return NextResponse.json(
      { error: 'Fornavn og etternavn må være minst 2 tegn.' },
      { status: 400 },
    );
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: 'Registrering er midlertidig utilgjengelig.' },
      { status: 503 },
    );
  }

  const service = getServiceSupabase();
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      full_name: `${firstName} ${lastName}`,
      onboarding_pending: true,
    },
  });

  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes('already') || message.includes('registered')) {
      return NextResponse.json(
        { error: 'Denne e-postadressen er allerede registrert.' },
        { status: 409 },
      );
    }
    console.error('[auth/register] createUser failed', error.message);
    return NextResponse.json(
      { error: 'Kunne ikke opprette kontoen. Prøv igjen.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, userId: data.user?.id ?? null });
}
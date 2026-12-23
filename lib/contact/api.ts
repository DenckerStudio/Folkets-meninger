import { NextResponse } from 'next/server';
import { requireCapTokenInBody } from '@/lib/cap';
import { isContactMessageCategory } from '@/lib/contact/categories';
import { hashContactClientIp } from '@/lib/contact/ip-hash';
import { sendContactMessageEmail } from '@/lib/email/nodemailer';
import { checkRateLimit } from '@/lib/rate-limit';
import { getServiceSupabase } from '@/lib/supabase';
import { getServerSupabase } from '@/lib/supabase-server';
import { trustedClientIp } from '@/lib/trusted-client-ip';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ContactApiDeps = {
  checkRateLimit: typeof checkRateLimit;
  requireCapTokenInBody: typeof requireCapTokenInBody;
  getServerSupabase: typeof getServerSupabase;
  getServiceSupabase: typeof getServiceSupabase;
  sendContactMessageEmail: typeof sendContactMessageEmail;
  serviceRoleConfigured: () => boolean;
  ipHashSecret: () => string | undefined;
};

export const contactApiDeps: ContactApiDeps = {
  checkRateLimit,
  requireCapTokenInBody,
  getServerSupabase,
  getServiceSupabase,
  sendContactMessageEmail,
  serviceRoleConfigured: () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
  ipHashSecret: () =>
    process.env.CONTACT_IP_HASH_SECRET?.trim() || process.env.ANALYTICS_COLLECT_SECRET?.trim(),
};

export async function handleContactPost(
  request: Request,
  deps: ContactApiDeps = contactApiDeps,
): Promise<NextResponse> {
  const ip = trustedClientIp(request);
  const rate = await deps.checkRateLimit(`contact:${ip}`, 5, 60_000);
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
    return NextResponse.json({ ok: true });
  }

  const capBlock = await deps.requireCapTokenInBody(body, 'contact');
  if (capBlock) {
    return capBlock;
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : '';
  const message =
    typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';
  const categoryRaw =
    typeof body.category === 'string' ? body.category.trim() : 'generelt';
  const category = isContactMessageCategory(categoryRaw) ? categoryRaw : 'generelt';
  const subject =
    typeof body.subject === 'string' ? body.subject.trim().slice(0, 200) : null;
  const pageUrl =
    typeof body.page_url === 'string' ? body.page_url.trim().slice(0, 500) : null;

  if (!name) {
    return NextResponse.json({ error: 'Oppgi navn.' }, { status: 400 });
  }
  if (!email || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Oppgi en gyldig e-postadresse.' }, { status: 400 });
  }
  if (message.length < 10) {
    return NextResponse.json(
      { error: 'Meldingen må være minst 10 tegn.' },
      { status: 400 },
    );
  }

  if (!deps.serviceRoleConfigured()) {
    return NextResponse.json(
      { error: 'Kontaktskjemaet er midlertidig utilgjengelig.' },
      { status: 503 },
    );
  }

  const supabaseAuth = await deps.getServerSupabase();
  const {
    data: { user },
  } = await supabaseAuth.auth.getUser();

  const ipHash = hashContactClientIp(ip, deps.ipHashSecret());

  const service = deps.getServiceSupabase();
  const { error } = await service.from('contact_messages').insert({
    name,
    email,
    category,
    subject: subject || null,
    message,
    page_url: pageUrl,
    user_id: user?.id ?? null,
    ip_hash: ipHash,
  });

  let persisted = !error;
  if (error) {
    console.error('[contact] insert failed', error.message);
  }

  let emailed = false;
  try {
    emailed = await deps.sendContactMessageEmail({
      name,
      email,
      category,
      subject,
      message,
      pageUrl,
    });
  } catch (emailError) {
    console.warn(
      '[contact] email skipped',
      emailError instanceof Error ? emailError.message : emailError,
    );
  }

  if (!persisted && !emailed) {
    return NextResponse.json({ error: 'Kunne ikke sende meldingen.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
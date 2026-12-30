import { NextResponse } from 'next/server';
import { ensurePublicUser } from '@/lib/ensure-public-user';
import { getServerSupabase } from '@/lib/supabase-server';
import { normalizeSignupAttributionPayload } from '@/lib/personalization/signup-attribution';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Ikke innlogget' }, { status: 401 });
  }

  const ip = trustedClientIp(request);
  const ipRate = await checkRateLimit(`signup-attribution:ip:${ip}`, 30, 3_600_000);
  if (!ipRate.ok) {
    return NextResponse.json({ error: 'For mange forsøk' }, { status: 429 });
  }

  const userRate = await checkRateLimit(`signup-attribution:user:${user.id}`, 3, 86_400_000);
  if (!userRate.ok) {
    return NextResponse.json({ error: 'Allerede registrert' }, { status: 409 });
  }

  const body = await request.json().catch(() => ({}));
  const payload = normalizeSignupAttributionPayload(body);
  if (!payload) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  await ensurePublicUser(user);

  const { error } = await supabase.rpc('record_signup_attribution_anonymous', {
    p_referral_source: payload.referral_source,
    p_fylke_code: payload.fylke_code,
    p_age_group: payload.age_group,
  });

  if (error) {
    if (/function|column|schema cache/i.test(error.message ?? '')) {
      console.warn('signup attribution rpc missing', error.message);
      return NextResponse.json({ ok: true, degraded: true });
    }
    console.error('signup attribution', error.message);
    return NextResponse.json({ error: 'Kunne ikke lagre anonym statistikk' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase-server';
import { normalizeSignupAttributionPayload } from '@/lib/personalization/signup-attribution';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Ikke innlogget' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const payload = normalizeSignupAttributionPayload(body);
  if (!payload) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const { error } = await supabase.rpc('record_signup_attribution_anonymous', {
    p_referral_source: payload.referral_source,
    p_referral_other: payload.referral_other,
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
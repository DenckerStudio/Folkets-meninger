import { NextResponse } from 'next/server';
import { loadInterestFeedForUser } from '@/lib/profile/interest-feed/service';
import { getServerSupabase } from '@/lib/supabase-server';
import { getServiceSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = await getServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Du må være logget inn' }, { status: 401 });
    }

    const service = getServiceSupabase();
    const payload = await loadInterestFeedForUser(service, user.id);
    return NextResponse.json(payload);
  } catch (error) {
    console.error('interest-feed GET error:', error);
    return NextResponse.json({ error: 'Kunne ikke hente hjertesak-feed' }, { status: 500 });
  }
}
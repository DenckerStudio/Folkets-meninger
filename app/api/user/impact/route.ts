import { NextResponse } from 'next/server';
import { loadUserProfileImpact } from '@/lib/profile/load-user-impact';
import { getServerSupabase } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = await getServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(null, { status: 401 });
    }

    const impact = await loadUserProfileImpact(user.id);
    return NextResponse.json(impact);
  } catch (error) {
    console.error('User impact error:', error);
    return NextResponse.json(null, { status: 500 });
  }
}
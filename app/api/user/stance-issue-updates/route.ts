import { NextResponse } from 'next/server';
import { loadStanceIssueUpdatesForUser } from '@/lib/stances/load-stance-issue-updates.server';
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
      return NextResponse.json({}, { status: 200 });
    }

    const service = getServiceSupabase();
    const updates = await loadStanceIssueUpdatesForUser(service, user.id);
    return NextResponse.json(updates);
  } catch (error) {
    console.error('Stance issue updates error:', error);
    return NextResponse.json({});
  }
}
import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { getServiceSupabase } from '@/lib/supabase';
import type { NyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/types';

export async function loadNyhetsbrevWeekStats(
  windowStartIso: string,
  windowEndIso: string,
  service: SupabaseClient = getServiceSupabase(),
): Promise<Pick<NyhetsbrevWeekStats, 'newUsers' | 'votesCast'>> {
  const [usersRes, votesRes] = await Promise.all([
    service
      .from('users')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', windowStartIso)
      .lte('created_at', windowEndIso),
    service
      .from('poll_votes')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', windowStartIso)
      .lte('created_at', windowEndIso),
  ]);

  return {
    newUsers: usersRes.count ?? 0,
    votesCast: votesRes.count ?? 0,
  };
}
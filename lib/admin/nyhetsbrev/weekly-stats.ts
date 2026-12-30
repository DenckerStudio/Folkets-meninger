import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { NyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/types';
import { NyhetsbrevSourceLoadError } from '@/lib/admin/nyhetsbrev/load-errors';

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

  if (usersRes.error) {
    logPostgrestError('[admin/nyhetsbrev] stats users', usersRes.error);
    throw new NyhetsbrevSourceLoadError('Kunne ikke hente antall nye brukere for uka.');
  }
  if (votesRes.error) {
    logPostgrestError('[admin/nyhetsbrev] stats votes', votesRes.error);
    throw new NyhetsbrevSourceLoadError('Kunne ikke hente antall avgitte stemmer for uka.');
  }

  return {
    newUsers: usersRes.count ?? 0,
    votesCast: votesRes.count ?? 0,
  };
}
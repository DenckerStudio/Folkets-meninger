import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { AdminOversiktVoteActivity } from '@/lib/admin/oversikt/types';
import { getServiceSupabase } from '@/lib/supabase';

async function countPollVotesSince(iso: string, until: string): Promise<number | null> {
  const service = getServiceSupabase();
  const { count, error } = await service
    .from('poll_votes')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', iso)
    .lte('created_at', until);

  if (error) {
    logPostgrestError('[admin/oversikt] poll_votes count', error);
    return null;
  }
  return count !== null && Number.isSafeInteger(count) && count >= 0 ? count : null;
}

export async function loadAdminOversiktVoteActivity(): Promise<AdminOversiktVoteActivity> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 'unavailable', last24Hours: null, last7Days: null };
  }

  const now = Date.now();
  const until = new Date(now).toISOString();
  const since24h = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const since7d = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [last24Hours, last7Days] = await Promise.all([
    countPollVotesSince(since24h, until),
    countPollVotesSince(since7d, until),
  ]);

  if (last24Hours === null && last7Days === null) {
    return { status: 'unavailable', last24Hours: null, last7Days: null };
  }

  return {
    status: 'ready',
    last24Hours,
    last7Days,
  };
}
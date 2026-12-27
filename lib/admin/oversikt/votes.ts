import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { AdminOversiktVoteActivity } from '@/lib/admin/oversikt/types';
import { getServiceSupabase } from '@/lib/supabase';

async function countPollVotesSince(iso: string): Promise<number | null> {
  const service = getServiceSupabase();
  const { count, error } = await service
    .from('poll_votes')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', iso);

  if (error) {
    logPostgrestError('[admin/oversikt] poll_votes count', error);
    return null;
  }
  return count ?? 0;
}

export async function loadAdminOversiktVoteActivity(): Promise<AdminOversiktVoteActivity> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { status: 'unavailable', last24Hours: null, last7Days: null };
  }

  const now = Date.now();
  const since24h = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const since7d = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [last24Hours, last7Days] = await Promise.all([
    countPollVotesSince(since24h),
    countPollVotesSince(since7d),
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
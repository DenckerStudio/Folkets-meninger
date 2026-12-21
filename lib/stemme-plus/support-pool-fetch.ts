import type { SupabaseClient } from '@supabase/supabase-js';
import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';

type RpcRow = {
  goal_id: string;
  title: string;
  description: string | null;
  target_amount_nok: number;
  period_start: string;
  period_end: string | null;
  raised_nok: number;
  percent: number | string;
  remaining_nok: number;
};

export async function fetchActiveSupportPool(
  supabase: SupabaseClient,
): Promise<ActiveSupportPool | null> {
  const { data, error } = await supabase.rpc('get_active_support_pool').maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    return null;
  }
  const row = data as RpcRow;
  return {
    goal_id: row.goal_id,
    title: row.title,
    description: row.description,
    target_amount_nok: row.target_amount_nok,
    period_start: row.period_start,
    period_end: row.period_end,
    raised_nok: row.raised_nok,
    percent: typeof row.percent === 'string' ? Number(row.percent) : row.percent,
    remaining_nok: row.remaining_nok,
  };
}
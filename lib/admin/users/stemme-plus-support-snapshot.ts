import 'server-only';

import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';
import { getServiceSupabase } from '@/lib/supabase';

export type StemmePlusSupportBreakdown = {
  monthlyNok: number;
  oneTimeNok: number;
};

export type StemmePlusSupportSnapshot = {
  pool: ActiveSupportPool | null;
  breakdown: StemmePlusSupportBreakdown | null;
  dataMissing: boolean;
};

const CONTRIBUTION_PAGE_SIZE = 1000;

function mapPoolRow(row: Record<string, unknown>): ActiveSupportPool {
  return {
    goal_id: String(row.goal_id),
    title: String(row.title ?? ''),
    description: typeof row.description === 'string' ? row.description : null,
    target_amount_nok: Number(row.target_amount_nok ?? 0),
    period_start: String(row.period_start ?? ''),
    period_end: typeof row.period_end === 'string' ? row.period_end : null,
    raised_nok: Number(row.raised_nok ?? 0),
    percent: Number(row.percent ?? 0),
    remaining_nok: Number(row.remaining_nok ?? 0),
  };
}

async function fetchContributionBreakdown(
  service: ReturnType<typeof getServiceSupabase>,
  periodStart: string,
  periodEnd: string | null,
): Promise<{ breakdown: StemmePlusSupportBreakdown } | { error: true }> {
  let monthlyOre = 0;
  let oneTimeOre = 0;
  let offset = 0;

  for (;;) {
    let query = service
      .from('support_contributions')
      .select('kind, amount_ore, refunded_ore')
      .gte('paid_at', periodStart)
      .order('paid_at', { ascending: true })
      .range(offset, offset + CONTRIBUTION_PAGE_SIZE - 1);
    if (periodEnd) {
      query = query.lte('paid_at', periodEnd);
    }

    const { data: rows, error } = await query;
    if (error) return { error: true };

    const batch = rows ?? [];
    for (const row of batch) {
      const net = Math.max(
        Number((row as { amount_ore: number }).amount_ore) -
          Number((row as { refunded_ore: number }).refunded_ore ?? 0),
        0,
      );
      const kind = String((row as { kind: string }).kind);
      if (kind === 'stemme_plus_subscription') monthlyOre += net;
      else if (kind === 'one_time_donation') oneTimeOre += net;
    }

    if (batch.length < CONTRIBUTION_PAGE_SIZE) break;
    offset += CONTRIBUTION_PAGE_SIZE;
  }

  return {
    breakdown: {
      monthlyNok: Math.floor(monthlyOre / 100),
      oneTimeNok: Math.floor(oneTimeOre / 100),
    },
  };
}

export async function getStemmePlusSupportSnapshot(): Promise<StemmePlusSupportSnapshot> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return { pool: null, breakdown: null, dataMissing: true };
  }

  const service = getServiceSupabase();
  const { data: poolRow, error: poolError } = await service.rpc('get_active_support_pool').maybeSingle();

  if (poolError) {
    return { pool: null, breakdown: null, dataMissing: true };
  }

  if (!poolRow) {
    return { pool: null, breakdown: null, dataMissing: false };
  }

  const pool = mapPoolRow(poolRow as Record<string, unknown>);
  const breakdownResult = await fetchContributionBreakdown(
    service,
    pool.period_start,
    pool.period_end,
  );

  if ('error' in breakdownResult) {
    return { pool: null, breakdown: null, dataMissing: true };
  }

  return {
    pool,
    breakdown: breakdownResult.breakdown,
    dataMissing: false,
  };
}
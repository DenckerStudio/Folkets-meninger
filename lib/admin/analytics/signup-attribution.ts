import { cache } from 'react';
import { getServiceSupabase } from '@/lib/supabase';
import { SIGNUP_ATTRIBUTION_MIN_GROUP_SIZE } from '@/lib/onboarding/signup-profile-config';
import { requireAdmin } from '@/lib/admin/gate';

export type SignupAttributionAggregateRow = { key: string; count: number };

export type SignupAttributionAggregates = {
  min_group_size: number;
  referral_source: SignupAttributionAggregateRow[];
  fylke_code: SignupAttributionAggregateRow[];
  age_group: SignupAttributionAggregateRow[];
  period_months: string[];
};

function mapRows(raw: unknown): SignupAttributionAggregateRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row) => {
      if (!row || typeof row !== 'object') return null;
      const key = String((row as { key?: unknown }).key ?? '');
      const count = Number((row as { count?: unknown }).count);
      if (!key || !Number.isFinite(count)) return null;
      return { key, count: Math.round(count) };
    })
    .filter((row): row is SignupAttributionAggregateRow => row !== null);
}

export const loadSignupAttributionAggregates = cache(
  async (adminUserId: string): Promise<SignupAttributionAggregates | null> => {
    const service = getServiceSupabase();
    const { data, error } = await service.rpc('admin_get_signup_attribution_aggregates', {
      p_admin_user_id: adminUserId,
      p_min_group_size: SIGNUP_ATTRIBUTION_MIN_GROUP_SIZE,
    });

    if (error) {
      if (/function|column|schema cache/i.test(error.message ?? '')) {
        return {
          min_group_size: SIGNUP_ATTRIBUTION_MIN_GROUP_SIZE,
          referral_source: [],
          fylke_code: [],
          age_group: [],
          period_months: [],
        };
      }
      throw error;
    }

    const body = (data ?? {}) as Record<string, unknown>;
    return {
      min_group_size: Number(body.min_group_size) || SIGNUP_ATTRIBUTION_MIN_GROUP_SIZE,
      referral_source: mapRows(body.referral_source),
      fylke_code: mapRows(body.fylke_code),
      age_group: mapRows(body.age_group),
      period_months: Array.isArray(body.period_months)
        ? body.period_months.map(String)
        : [],
    };
  },
);

export async function getSignupAttributionAggregatesForAdmin(): Promise<
  SignupAttributionAggregates | { error: string }
> {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return { error: auth.error };
  }
  try {
    const data = await loadSignupAttributionAggregates(auth.userId);
    return data ?? { error: 'Ingen data' };
  } catch {
    return { error: 'Kunne ikke laste anonym statistikk' };
  }
}
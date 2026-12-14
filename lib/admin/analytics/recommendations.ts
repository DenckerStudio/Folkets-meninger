import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import { isMissingAnalyticsRpc } from '@/lib/admin/analytics/overview';
import { parseAdminRecommendationsRpcPayload } from '@/lib/admin/analytics/recommendations.shared';
import type { AdminRecommendationsLoadResult } from '@/lib/admin/analytics/recommendations.types';

export async function loadAdminRecommendations(
  adminUserId: string,
): Promise<AdminRecommendationsLoadResult> {
  const service = getServiceSupabase();
  const { data, error } = await service.rpc('admin_get_latest_recommendations', {
    p_admin_user_id: adminUserId,
  });

  if (error) {
    if (isMissingAnalyticsRpc(error)) {
      return { ready: false, snapshot: null };
    }
    throw error;
  }

  if (data === null) {
    return { ready: true, snapshot: null };
  }

  const snapshot = parseAdminRecommendationsRpcPayload(data);
  if (!snapshot) {
    return { ready: true, snapshot: null };
  }

  return { ready: true, snapshot };
}
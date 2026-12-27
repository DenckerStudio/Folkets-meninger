import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import type { RybbitTopPageRow } from '@/lib/admin/analytics/rybbit-admin-client.shared';
import type { UmamiAdminStatsResult } from '@/lib/admin/analytics/umami-admin-stats.shared';
import type { EditorialInsightTopPageRow } from '@/lib/admin/editorial-insight/types';

export type AdminTrafficInsightsResult = {
  periodDays: AdminStatsPeriodDays;
  rybbit:
    | { status: 'not_configured' }
    | { status: 'unavailable' }
    | {
        status: 'ready';
        adminUrl: string;
        sessions: number;
        pageviews: number;
        users: number;
        topPages: RybbitTopPageRow[];
      };
  umami: UmamiAdminStatsResult;
  mergedTopPages: EditorialInsightTopPageRow[];
};
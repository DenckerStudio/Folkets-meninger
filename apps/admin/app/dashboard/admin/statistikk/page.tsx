import { AdminBackLink } from '@/admin-components/admin-app-shell';
import AdminStatistikkClient from './admin-statistikk-client';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import {
  loadAdminAnalyticsEmbedTools,
  resolveAdminAnalyticsEmbedTabId,
} from '@/lib/admin/analytics/admin-analytics-embed-tools';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { loadAdminOpsToolsForPlacement } from '@/lib/admin/ops-tools/placements';
import type { AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import type { AdminAnalyticsEmbedToolId } from '@/lib/admin/analytics/admin-analytics-embed-tools';

export const dynamic = 'force-dynamic';

export default async function AdminStatistikkPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(adminHubRoutes.statistikk);
  const resolved = await searchParams;
  const embedTools = loadAdminAnalyticsEmbedTools();
  const verktoyRaw = Array.isArray(resolved.verktoy) ? resolved.verktoy[0] : resolved.verktoy;
  const analyticsIds = new Set(embedTools.map((tool) => tool.id));
  const initialEmbedTab =
    typeof verktoyRaw === 'string' && analyticsIds.has(verktoyRaw as AdminAnalyticsEmbedToolId)
      ? resolveAdminAnalyticsEmbedTabId(verktoyRaw, embedTools)
      : resolveAdminAnalyticsEmbedTabId(null, embedTools);
  const opsTools = loadAdminOpsToolsForPlacement('statistikk');
  const opsIds = new Set(opsTools.map((tool) => tool.id));
  const initialOpsTab =
    typeof verktoyRaw === 'string' && opsIds.has(verktoyRaw as AdminOpsToolId)
      ? (verktoyRaw as AdminOpsToolId)
      : null;
  const faneRaw = Array.isArray(resolved.fane) ? resolved.fane[0] : resolved.fane;
  const initialStatTab = faneRaw?.trim() || null;

  const umamiAdminUrl = process.env.UMAMI_ADMIN_URL?.trim() || null;
  const umamiShareUrl = process.env.UMAMI_SHARE_URL?.trim() || null;

  return (
    <div className="space-y-6">
      <AdminBackLink />
      <PageHeader
        as="h1"
        title="Statistikk"
        description="Plattformtall, trafikk, deling, feil og innebygde analyseverktøy."
      />
      <AdminStatistikkClient
        umamiAdminUrl={umamiAdminUrl}
        umamiShareUrl={umamiShareUrl}
        analyticsEmbedTools={embedTools}
        initialAnalyticsEmbedTabId={initialEmbedTab}
        opsEmbedTools={opsTools}
        initialOpsEmbedTabId={initialOpsTab}
        initialTabId={initialStatTab}
      />
    </div>
  );
}
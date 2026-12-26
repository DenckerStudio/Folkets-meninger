import { AdminBackLink } from '@/admin-components/admin-app-shell';
import AdminStatistikkClient from './admin-statistikk-client';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import {
  loadAdminAnalyticsEmbedTools,
  resolveAdminAnalyticsEmbedTabId,
} from '@/lib/admin/analytics/admin-analytics-embed-tools';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export default async function AdminStatistikkPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(adminHubRoutes.statistikk);
  const resolved = await searchParams;
  const embedTools = loadAdminAnalyticsEmbedTools();
  const tabRaw = Array.isArray(resolved.verktoy) ? resolved.verktoy[0] : resolved.verktoy;
  const initialEmbedTab = resolveAdminAnalyticsEmbedTabId(tabRaw, embedTools);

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
      />
    </div>
  );
}
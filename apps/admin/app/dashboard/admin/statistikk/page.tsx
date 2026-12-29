import { redirect } from 'next/navigation';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import AdminStatistikkClient from './admin-statistikk-client';
import { AdminPhase3HubLinks } from '@/components/admin/admin-phase3-hub-links';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { resolveAdminStatistikkTabId } from '@/lib/admin/analytics/statistikk-tabs';

export const dynamic = 'force-dynamic';

export default async function AdminStatistikkPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(adminHubRoutes.statistikk);
  const resolved = await searchParams;
  const faneRaw = Array.isArray(resolved.fane) ? resolved.fane[0] : resolved.fane;
  const verktoyRaw = Array.isArray(resolved.verktoy) ? resolved.verktoy[0] : resolved.verktoy;

  if (faneRaw?.trim() === 'feil') {
    redirect(`${adminHubRoutes.driftOgHelse}#admin-drift-glitchtip`);
  }

  if (faneRaw?.trim() === 'verktoy' || verktoyRaw?.trim()) {
    const params = new URLSearchParams();
    if (verktoyRaw?.trim()) params.set('verktoy', verktoyRaw.trim());
    const qs = params.toString();
    redirect(qs ? `${adminHubRoutes.driftOgHelse}?${qs}` : adminHubRoutes.driftOgHelse);
  }

  const initialStatTab = faneRaw?.trim() || null;
  const initialTab = resolveAdminStatistikkTabId(initialStatTab);

  const umamiAdminUrl = process.env.UMAMI_ADMIN_URL?.trim() || null;

  return (
    <div className="space-y-6">
      <AdminBackLink />
      <PageHeader
        as="h1"
        title="Statistikk"
        description="Trafikk, engasjement, ytelse og eksport — uten driftverktøy."
      />
      <AdminPhase3HubLinks current="statistikk" />
      <AdminStatistikkClient umamiAdminUrl={umamiAdminUrl} initialTabId={initialTab} />
    </div>
  );
}
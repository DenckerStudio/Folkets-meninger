import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { AdminPhase3HubLinks } from '@/components/admin/admin-phase3-hub-links';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { loadDriftServiceCards } from '@/lib/admin/drift/service-catalog';
import { AdminDriftClient } from './admin-drift-client';

export const dynamic = 'force-dynamic';

export default async function AdminDriftOgHelsePage() {
  await requireAdminPage(adminHubRoutes.driftOgHelse);
  const serviceCards = loadDriftServiceCards();

  return (
    <div className="space-y-6">
      <AdminBackLink />
      <PageHeader
        as="h1"
        title="Drift og helse"
        description="Oppetid, feil, automatiseringer, server og lokal AI — native oversikt uten iframes."
      />
      <AdminPhase3HubLinks current="drift" />
      <AdminDriftClient serviceCards={serviceCards} />
    </div>
  );
}
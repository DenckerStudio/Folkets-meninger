import { PageHeader } from '@/components/page-header';
import { EditorialInsightClient } from '@/components/admin/editorial-insight/editorial-insight-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export default async function AdminEditorialInsightPage() {
  await requireAdminPage(adminHubRoutes.innsikt);

  return (
    <div className="space-y-8">
      <PageHeader
        as="h1"
        title="Hva lurer folk på?"
        description="Lesemønstre, søk og tilbakemeldinger — kun for redaksjonell vurdering. «Lag utkast» oppretter aldri publisering automatisk."
      />
      <EditorialInsightClient />
    </div>
  );
}
import { Suspense } from 'react';
import { OfficialCandidatesSection } from '@/components/admin/editorial-insight/official-candidates-section';
import { PageHeader } from '@/components/page-header';
import { EditorialInsightClient } from '@/components/admin/editorial-insight/editorial-insight-client';
import {
  AdminPlacementOpsToolsSection,
  readOpsToolTabParam,
} from '@/components/admin/ops-tools/admin-placement-ops-tools-section';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export default async function AdminEditorialInsightPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(adminHubRoutes.innsikt);
  const resolved = await searchParams;
  const initialOpsTab = readOpsToolTabParam('innsikt', resolved);

  return (
    <div className="space-y-8">
      <PageHeader
        as="h1"
        title="Hva lurer folk på?"
        description="Lesemønstre, søk og tilbakemeldinger — kun for redaksjonell vurdering. «Lag utkast» oppretter aldri publisering automatisk."
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Henter redaksjonelle muligheter fra Stortinget…</p>}>
        <OfficialCandidatesSection />
      </Suspense>
      <EditorialInsightClient />
      <AdminPlacementOpsToolsSection
        placement="innsikt"
        title="Undersøkelser (Formbricks)"
        description="Administrer mikro-undersøkelser og anonyme besøksundersøkelser."
        initialTabId={initialOpsTab}
      />
    </div>
  );
}
import { PageHeader } from '@/components/page-header';
import { AdminHindsightPanel } from '@/components/admin/ops-tools/admin-hindsight-panel';
import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default async function AdminHindsightPage() {
  await requireAdminPage(routes.adminHindsight);

  return (
    <div className="space-y-8">
      <PageHeader
        as="h1"
        title="AI-minne"
        description="Hindsight — felles minnebank for administratorer. Søk og lagre fakta uten å forlate admin-huben."
      />
      <AdminHindsightPanel />
    </div>
  );
}
import { AdminPersonvernOversiktBanner } from '@/components/admin/admin-personvern-oversikt-banner';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';
import { AdminOversiktClient } from './admin-oversikt-client';

export const dynamic = 'force-dynamic';

export default async function AdminHubPage() {
  await requireAdminPage(routes.admin);

  return (
    <div className="space-y-6">
      <PageHeader
        as="h1"
        title="Dagens gjøremål"
        description="Utkastkø, drift, aktivitet og personvernvarsler — oppdatert fra ekte data uten å forlate oversikten."
      />
      <AdminPersonvernOversiktBanner />
      <AdminOversiktClient />
    </div>
  );
}
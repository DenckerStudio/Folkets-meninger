import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';
import { AdminOversiktClient } from './admin-oversikt-client';

export const dynamic = 'force-dynamic';

export default async function AdminHubPage() {
  await requireAdminPage(routes.admin);

  return <AdminOversiktClient />;
}

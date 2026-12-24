import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';
import AdminBegreperClient from './admin-begreper-client';

export const dynamic = 'force-dynamic';

export default async function AdminBegreperPage() {
  await requireAdminPage(routes.adminGlossary);
  return <AdminBegreperClient />;
}
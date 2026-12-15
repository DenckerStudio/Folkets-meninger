import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';
import AdminInnspillClient from './admin-innspill-client';

export const dynamic = 'force-dynamic';

export default async function AdminInnspillPage() {
  await requireAdminPage(routes.adminInnspill);
  return <AdminInnspillClient />;
}
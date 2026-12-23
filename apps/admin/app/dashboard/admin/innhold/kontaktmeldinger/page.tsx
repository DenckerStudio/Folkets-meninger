import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';
import AdminKontaktmeldingerClient from './admin-kontaktmeldinger-client';

export const dynamic = 'force-dynamic';

export default async function AdminKontaktmeldingerPage() {
  await requireAdminPage(routes.adminKontaktmeldinger);
  return <AdminKontaktmeldingerClient />;
}
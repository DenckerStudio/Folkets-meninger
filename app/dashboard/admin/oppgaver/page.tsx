import AdminOppgaverClient from './admin-oppgaver-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default async function AdminOppgaverPage() {
  await requireAdminPage(routes.adminOppgaver);

  return <AdminOppgaverClient />;
}
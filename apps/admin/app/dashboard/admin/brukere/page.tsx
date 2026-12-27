import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';
import AdminBrukereClient from './admin-brukere-client';

export const dynamic = 'force-dynamic';

export default async function AdminBrukerePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(routes.adminBrukere);
  const params = await searchParams;
  const qRaw = params.q;
  const openUserId = typeof qRaw === 'string' ? qRaw : Array.isArray(qRaw) ? qRaw[0] : undefined;
  return <AdminBrukereClient openUserIdFromQuery={openUserId} />;
}

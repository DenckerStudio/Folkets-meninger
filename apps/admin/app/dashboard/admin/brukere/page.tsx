import { requireAdminPage } from '@/lib/admin/gate';
import { parseBrukereOpenUserId } from '@/lib/admin/users/parse-brukere-open-query';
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
  const q = typeof qRaw === 'string' ? qRaw : Array.isArray(qRaw) ? qRaw[0] : undefined;
  const openUserId = parseBrukereOpenUserId(q);
  return <AdminBrukereClient openUserIdFromQuery={openUserId ?? undefined} />;
}

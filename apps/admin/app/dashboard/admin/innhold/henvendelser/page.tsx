import { requireAdminPage } from '@/lib/admin/gate';
import { AdminHenvendelserClient } from '@/components/admin/henvendelser/admin-henvendelser-client';
import { parseHenvendelserPageTab } from '@/lib/admin/henvendelser/parse-tab';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default async function AdminHenvendelserPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(routes.adminHenvendelser);
  const params = await searchParams;
  const initialTab = parseHenvendelserPageTab(params.fane);
  return <AdminHenvendelserClient initialTab={initialTab} />;
}
import { NyhetsbrevAdminClient } from '@/components/admin/nyhetsbrev/nyhetsbrev-admin-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export default async function AdminNyhetsbrevPage() {
  await requireAdminPage(adminHubRoutes.innhold.nyhetsbrev);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <NyhetsbrevAdminClient />
    </div>
  );
}
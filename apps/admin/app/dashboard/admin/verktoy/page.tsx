import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default async function AdminVerktoyLegacyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return legacyAdminPageRedirect(routes.adminVerktoy, await searchParams);
}
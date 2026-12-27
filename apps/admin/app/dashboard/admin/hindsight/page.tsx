import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default async function AdminHindsightLegacyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return legacyAdminPageRedirect(routes.adminHindsight, await searchParams);
}
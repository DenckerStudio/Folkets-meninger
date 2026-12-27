import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default async function LegacyAdminInnholdInnspillPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await legacyAdminPageRedirect(routes.adminInnspill, await searchParams);
}
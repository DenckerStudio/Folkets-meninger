import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export default async function AdminKilderLegacyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await legacyAdminPageRedirect('/dashboard/admin/data/kilder', await searchParams);
}
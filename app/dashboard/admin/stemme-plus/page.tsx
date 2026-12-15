import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export default async function LegacyAdminStemmePlusPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await legacyAdminPageRedirect('/dashboard/admin/stemme-plus', await searchParams);
}
import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export default async function LegacyAdminResearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await legacyAdminPageRedirect('/dashboard/admin/research', await searchParams);
}
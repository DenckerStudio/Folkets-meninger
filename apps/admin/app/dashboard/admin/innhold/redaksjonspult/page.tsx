import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export default async function LegacyRedaksjonspultPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await legacyAdminPageRedirect('/dashboard/admin/innhold/redaksjonspult', await searchParams);
}
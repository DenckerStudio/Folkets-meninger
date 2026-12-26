import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export default async function LegacyAdminOrdVsHandlingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await legacyAdminPageRedirect('/dashboard/admin/innhold/ord-vs-handling', await searchParams);
}
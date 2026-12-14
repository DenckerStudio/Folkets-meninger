import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export default async function LegacyAdminEmbeddingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await legacyAdminPageRedirect('/dashboard/admin/embeddings', await searchParams);
}
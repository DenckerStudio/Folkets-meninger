import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export default async function AdminEmbeddingsLegacyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await legacyAdminPageRedirect('/dashboard/admin/data/embeddings', await searchParams);
}
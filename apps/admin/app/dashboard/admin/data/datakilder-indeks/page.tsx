import AdminDatakilderIndeksClient from './admin-datakilder-indeks-client';
import { requireAdminPage } from '@/lib/admin/gate';
import {
  embeddingCoverageNotReady,
  loadAdminEmbeddingCoverage,
} from '@/lib/admin/embeddings/coverage';
import { resolveAdminDatakilderIndeksTabId } from '@/lib/admin/datakilder-indeks/navigation';
import { loadAdminKildeOverview, kildeOverviewNotReady } from '@/lib/admin/kilder/overview';
import { routes } from '@/lib/routes';
import { getServerSupabase } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<{ fane?: string }>;
};

export default async function AdminDatakilderIndeksPage({ searchParams }: PageProps) {
  await requireAdminPage(routes.adminDatakilderIndeks);

  const params = await searchParams;
  const initialTab = resolveAdminDatakilderIndeksTabId(params.fane);

  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let kilder = kildeOverviewNotReady;
  let embeddings = embeddingCoverageNotReady;
  if (user?.id) {
    try {
      kilder = await loadAdminKildeOverview(user.id);
    } catch {
      kilder = kildeOverviewNotReady;
    }
    try {
      embeddings = await loadAdminEmbeddingCoverage(user.id);
    } catch {
      embeddings = embeddingCoverageNotReady;
    }
  }

  return (
    <AdminDatakilderIndeksClient
      initialTab={initialTab}
      initialKilder={kilder}
      initialEmbeddings={embeddings}
    />
  );
}
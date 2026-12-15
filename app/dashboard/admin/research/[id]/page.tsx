import { permanentRedirect } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LegacyAdminResearchClusterPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === 'string') qs.set(key, value);
  }
  const suffix = qs.toString() ? `?${qs}` : '';
  const dest = `${routes.adminResearchCluster(id)}${suffix}`;
  await requireAdminPage(dest.split('?')[0] ?? routes.adminResearch);
  permanentRedirect(dest);
}
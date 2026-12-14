import { permanentRedirect } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function LegacyAdminResearchTopicPage({ params }: PageProps) {
  const { id } = await params;
  const dest = routes.adminResearchTopic(id);
  await requireAdminPage(dest);
  permanentRedirect(dest);
}
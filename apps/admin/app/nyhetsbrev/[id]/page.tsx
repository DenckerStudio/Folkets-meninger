import { redirect } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ id: string }>;
};

/** Varslingslenke fra push/innboks → nyhetsbrev-siden (utm.). */
export default async function NyhetsbrevNotificationLinkPage({ params }: PageProps) {
  const { id } = await params;
  await requireAdminPage(adminHubRoutes.innhold.nyhetsbrev);
  const base = adminHubRoutes.innhold.nyhetsbrev;
  redirect(`${base}?utkast=${encodeURIComponent(id)}`);
}
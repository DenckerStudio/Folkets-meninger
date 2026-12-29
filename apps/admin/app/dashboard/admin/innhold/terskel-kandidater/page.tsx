import { redirect } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminPollThresholdCandidatesRedirect({
  searchParams,
}: PageProps) {
  await requireAdminPage(adminHubRoutes.innhold.terskelKandidater);
  const params = await searchParams;
  const qs = new URLSearchParams();
  qs.set('fane', 'kandidater');
  for (const [key, value] of Object.entries(params)) {
    if (key === 'fane') continue;
    if (typeof value === 'string') qs.set(key, value);
    else if (Array.isArray(value) && value[0]) qs.set(key, value[0]);
  }
  const query = qs.toString();
  redirect(query ? `${adminHubRoutes.innhold.sak}?${query}` : adminHubRoutes.innhold.terskelKandidater);
}
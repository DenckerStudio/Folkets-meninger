import { redirect } from 'next/navigation';
import { resolveAdminLegacyRedirect } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminRedaksjonspultGjennomgangPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string') qs.set(key, value);
    else if (Array.isArray(value) && value[0]) qs.set(key, value[0]);
  }
  const search = qs.toString() ? `?${qs.toString()}` : '';
  const dest =
    resolveAdminLegacyRedirect(
      '/dashboard/admin/innhold/redaksjonspult/gjennomgang',
      search,
    ) ?? '/dashboard/admin/godkjenning';
  redirect(dest);
}
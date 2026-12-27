import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminRedaksjonspultGjennomgangPage({ searchParams }: PageProps) {
  await legacyAdminPageRedirect(
    '/dashboard/admin/innhold/redaksjonspult/gjennomgang',
    await searchParams,
    { permanent: false },
  );
}
import { legacyAdminPageRedirect } from '@/lib/admin/legacy-admin-page';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminWakeupReportsPage({ searchParams }: PageProps) {
  await legacyAdminPageRedirect(
    '/dashboard/admin/innhold/vekkerklokke-rapport',
    await searchParams,
    { permanent: false },
  );
}
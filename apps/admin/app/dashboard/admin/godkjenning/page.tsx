import { redirect } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin/gate';
import { publiseringsstudioApprovalHref } from '@/lib/admin/publishing-studio/navigation';

export default async function AdminGodkjenningPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const destination = publiseringsstudioApprovalHref(await searchParams);
  await requireAdminPage(destination);
  redirect(destination);
}

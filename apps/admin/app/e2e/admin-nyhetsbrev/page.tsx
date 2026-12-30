import { notFound } from 'next/navigation';
import { NyhetsbrevAdminClient } from '@/components/admin/nyhetsbrev/nyhetsbrev-admin-client';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';

export const dynamic = 'force-dynamic';

export default function AdminNyhetsbrevE2ePage() {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <NyhetsbrevAdminClient e2eMode />
    </div>
  );
}
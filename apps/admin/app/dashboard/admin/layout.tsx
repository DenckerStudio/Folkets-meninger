import { requireAdminPage } from '@/lib/admin/gate';
import { countSiteFeedbackNy } from '@/lib/admin/site-feedback/service';
import { AdminAppShell } from '@/admin-components/admin-app-shell';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();

  let siteFeedbackNy = 0;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    siteFeedbackNy = await countSiteFeedbackNy();
  }

  return (
    <AdminAppShell navBadgeCounts={{ site_feedback_ny: siteFeedbackNy }}>
      {children}
    </AdminAppShell>
  );
}

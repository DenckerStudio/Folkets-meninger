import { requireAdminPage } from '@/lib/admin/gate';
import { countSiteFeedbackNy } from '@/lib/admin/site-feedback/service';
import { AdminShell } from '@/components/admin/admin-shell';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();

  let siteFeedbackNy = 0;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    siteFeedbackNy = await countSiteFeedbackNy();
  }

  return (
    <AdminShell navBadgeCounts={{ site_feedback_ny: siteFeedbackNy }}>
      {children}
    </AdminShell>
  );
}

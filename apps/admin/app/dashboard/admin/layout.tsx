import { requireAdminPage } from '@/lib/admin/gate';
import { countContactMessagesNy } from '@/lib/admin/contact-messages/service';
import { countSiteFeedbackNy } from '@/lib/admin/site-feedback/service';
import { AdminAppShell } from '@/admin-components/admin-app-shell';
import { AdminCommandMenu } from '@/components/admin/admin-command-menu';
import { buildAdminCmsSidebarLink } from '@/lib/cms/admin-entry';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();

  let siteFeedbackNy = 0;
  let contactMessagesNy = 0;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    siteFeedbackNy = await countSiteFeedbackNy();
    contactMessagesNy = await countContactMessagesNy();
  }

  const cmsLink = buildAdminCmsSidebarLink();

  return (
    <AdminAppShell
      navBadgeCounts={{
        site_feedback_ny: siteFeedbackNy,
        contact_messages_ny: contactMessagesNy,
      }}
      cmsLink={cmsLink}
      trailing={<AdminCommandMenu />}
    >
      {children}
    </AdminAppShell>
  );
}

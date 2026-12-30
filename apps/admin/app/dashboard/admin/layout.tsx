import { requireAdminPage } from '@/lib/admin/gate';
import { countContactMessagesNy } from '@/lib/admin/contact-messages/service';
import { countGodkjenningPending } from '@/lib/admin/godkjenning/pending-count';
import { countSiteFeedbackNy } from '@/lib/admin/site-feedback/service';
import { AdminAppShell } from '@/admin-components/admin-app-shell';
import { AdminCommandMenu } from '@/components/admin/admin-command-menu';
import { AdminNotificationsBell } from '@/admin-components/admin-notifications/admin-notifications-bell';
import { buildAdminCmsSidebarLink } from '@/lib/cms/admin-entry';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();

  let siteFeedbackNy = 0;
  let contactMessagesNy = 0;
  let godkjenningPending = 0;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    siteFeedbackNy = await countSiteFeedbackNy();
    contactMessagesNy = await countContactMessagesNy();
    godkjenningPending = await countGodkjenningPending();
  }

  const cmsLink = buildAdminCmsSidebarLink();

  return (
    <AdminAppShell
      navBadgeCounts={{
        godkjenning_pending: godkjenningPending,
        henvendelser_ny: siteFeedbackNy + contactMessagesNy,
      }}
      cmsLink={cmsLink}
      trailing={
        <>
          <AdminNotificationsBell />
          <AdminCommandMenu />
        </>
      }
    >
      {children}
    </AdminAppShell>
  );
}

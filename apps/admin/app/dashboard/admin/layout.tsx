import { requireAdminPage } from '@/lib/admin/gate';
import { countSiteFeedbackNy } from '@/lib/admin/site-feedback/service';
import { AdminAppShell } from '@/admin-components/admin-app-shell';
import { OpenPayloadCmsLink } from '@/admin-components/open-payload-cms-link';
import { AdminCommandMenu } from '@/components/admin/admin-command-menu';
import { isFmCmsSsoConfigured, resolveCmsAdminEntryHref } from '@/lib/cms/admin-entry';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();

  let siteFeedbackNy = 0;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    siteFeedbackNy = await countSiteFeedbackNy();
  }

  const cmsAdminHref = resolveCmsAdminEntryHref();
  const cmsAdminExternal = !isFmCmsSsoConfigured();

  return (
    <AdminAppShell
      navBadgeCounts={{ site_feedback_ny: siteFeedbackNy }}
      trailing={
        <>
          <OpenPayloadCmsLink href={cmsAdminHref} external={cmsAdminExternal} />
          <AdminCommandMenu />
        </>
      }
    >
      {children}
    </AdminAppShell>
  );
}

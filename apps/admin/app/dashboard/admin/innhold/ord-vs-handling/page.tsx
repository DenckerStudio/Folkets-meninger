import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { OrdVsHandlingClient } from '@/components/admin/ord-vs-handling/ord-vs-handling-client';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { listOrdVsHandlingDraftsForAdmin } from '@/lib/admin/ord-vs-handling/service';
import { isCmsConfigured } from '@/lib/cms/payload-client';

export const dynamic = 'force-dynamic';

export default async function AdminOrdVsHandlingPage() {
  await requireAdminPage(adminHubRoutes.innhold.ordVsHandling);

  const storageConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const cmsConfigured = isCmsConfigured();
  const { drafts, tableMissing } = storageConfigured
    ? await listOrdVsHandlingDraftsForAdmin()
    : { drafts: [], tableMissing: false };

  return (
    <div className="space-y-6" lang="nb-NO">
      <AdminBackLink />
      <PageHeader
        as="h2"
        title="Ord vs. handling"
        description="Automatisert utkastkø fra n8n med intern faktakvittering og 1-klikks godkjenning til CMS — kun utkast, aldri auto-publisering."
      />
      <OrdVsHandlingClient
        initialDrafts={drafts}
        tableMissing={tableMissing}
        cmsConfigured={cmsConfigured}
        storageConfigured={storageConfigured}
      />
    </div>
  );
}
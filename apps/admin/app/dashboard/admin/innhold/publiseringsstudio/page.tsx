import { Suspense } from 'react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import AdminGodkjenningClient from '../../godkjenning/admin-godkjenning-client';
import { PublishingStudioApprovalWorkspace } from '@/components/admin/publishing-studio/publishing-studio-approval-workspace';
import { PublishingStudioClient } from '@/components/admin/publishing-studio/publishing-studio-client';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { parsePublishingStudioTab } from '@/lib/admin/publishing-studio/navigation';
import { readOpsToolTabParam } from '@/components/admin/ops-tools/admin-placement-ops-tools-section';
import { PublishingOpsToolsSection } from '@/components/admin/publishing-studio/publishing-ops-tools-section';
import { countPostizPublishedOrScheduledTodayOslo } from '@/lib/admin/editorial-scheduling/postiz-day-count';
import {
  listNewsletterDraftsForAdmin,
  listSomeDraftsForAdmin,
} from '@/lib/admin/publishing-studio/service';
import { listOrdVsHandlingDraftsForAdmin } from '@/lib/admin/ord-vs-handling/service';
import { isCmsConfigured } from '@/lib/cms/payload-client';

export const dynamic = 'force-dynamic';

function readParam(
  searchParams: Record<string, string | string[] | undefined>,
  key: string,
): string | null {
  const raw = searchParams[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value?.trim() || null;
}

async function PublishingStudioBody({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const tab = parsePublishingStudioTab(searchParams.fane);

  // Køen skal være tilgjengelig selv om CMS/Postiz/Listmonk ikke svarer.
  // Ikke last redigeringsdata eller integrasjonsstatus for godkjenning.
  if (tab === 'godkjenning') {
    return (
      <PublishingStudioApprovalWorkspace>
        <AdminGodkjenningClient embedded />
      </PublishingStudioApprovalWorkspace>
    );
  }

  const sakId = readParam(searchParams, 'sak');
  const blogSlug = readParam(searchParams, 'blogg');
  const seedTitle = readParam(searchParams, 'tittel');

  const capabilities = loadPublishingStudioCapabilities();
  const storageConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const cmsConfigured = isCmsConfigured();

  const [{ drafts: someDrafts, tableMissing: someTableMissing }, newsletterList, someToday, ordList] =
    await Promise.all([
      listSomeDraftsForAdmin(),
      listNewsletterDraftsForAdmin(),
      countPostizPublishedOrScheduledTodayOslo(),
      storageConfigured
        ? listOrdVsHandlingDraftsForAdmin()
        : Promise.resolve({ drafts: [], tableMissing: false }),
    ]);

  const weeklyDraftId = readParam(searchParams, 'ukentlig');
  const newsletterDraftId = readParam(searchParams, 'utkast');

  const seedRelated =
    sakId && seedTitle
      ? { kind: 'sak' as const, id: sakId, title: seedTitle }
      : blogSlug && seedTitle
        ? { kind: 'blog' as const, id: blogSlug, title: seedTitle }
        : null;

  return (
    <>
    <PublishingStudioClient
      initialTab={tab}
      capabilities={capabilities}
      initialSomeDrafts={someDrafts}
      initialNewsletterDrafts={newsletterList.drafts}
      someTableMissing={someTableMissing}
      newsletterTableMissing={newsletterList.tableMissing}
      seedRelated={seedRelated}
      somePostsTodayOslo={someToday.count}
      postizCalendarConfigured={someToday.configured}
      ordVsHandlingDrafts={ordList.drafts}
      ordVsHandlingTableMissing={ordList.tableMissing}
      cmsConfigured={cmsConfigured}
      storageConfigured={storageConfigured}
      initialWeeklyDraftId={weeklyDraftId}
      initialNewsletterDraftId={newsletterDraftId}
    />
    <PublishingOpsToolsSection
      capabilities={capabilities}
      initialTabId={readOpsToolTabParam('publisering', searchParams, 'verktoy')}
      searchParams={searchParams}
    />
    </>
  );
}

export default async function AdminPubliseringsstudioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(adminHubRoutes.innhold.publiseringsstudio);
  const resolved = await searchParams;

  return (
    <div className="space-y-6 max-md:space-y-3" lang="nb-NO">
      <AdminBackLink />
      <PageHeader
        as="h2"
        title="Publiseringsstudio"
        description="Gjennomgå utkast, rediger innhold og planlegg publisering på ett sted. Ingenting sendes automatisk."
        hideDescriptionOnMobile
        className="max-md:space-y-1"
      />
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Laster publiseringsstudio …</p>}
      >
        <PublishingStudioBody searchParams={resolved} />
      </Suspense>
    </div>
  );
}
import { Suspense } from 'react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { PublishingStudioClient } from '@/components/admin/publishing-studio/publishing-studio-client';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { countPostizPublishedOrScheduledTodayOslo } from '@/lib/admin/editorial-scheduling/postiz-day-count';
import {
  listNewsletterDraftsForAdmin,
  listSomeDraftsForAdmin,
} from '@/lib/admin/publishing-studio/service';

export const dynamic = 'force-dynamic';

type StudioTab = 'some' | 'nyhetsbrev';

function parseTab(value: string | string[] | undefined): StudioTab {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'nyhetsbrev' ? 'nyhetsbrev' : 'some';
}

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
  const tab = parseTab(searchParams.fane);
  const sakId = readParam(searchParams, 'sak');
  const blogSlug = readParam(searchParams, 'blogg');
  const seedTitle = readParam(searchParams, 'tittel');

  const capabilities = loadPublishingStudioCapabilities();
  const [{ drafts: someDrafts, tableMissing: someTableMissing }, newsletterList, someToday] =
    await Promise.all([
      listSomeDraftsForAdmin(),
      listNewsletterDraftsForAdmin(),
      countPostizPublishedOrScheduledTodayOslo(),
    ]);

  const seedRelated =
    sakId && seedTitle
      ? { kind: 'sak' as const, id: sakId, title: seedTitle }
      : blogSlug && seedTitle
        ? { kind: 'blog' as const, id: blogSlug, title: seedTitle }
        : null;

  return (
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
    />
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
    <div className="space-y-6" lang="nb-NO">
      <AdminBackLink />
      <PageHeader
        as="h2"
        title="Publiseringsstudio"
        description="Forbered SoMe-innlegg og nyhetsbrev som utkast. Ingenting publiseres eller sendes automatisk fra studioet."
      />
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Laster publiseringsstudio …</p>}
      >
        <PublishingStudioBody searchParams={resolved} />
      </Suspense>
    </div>
  );
}
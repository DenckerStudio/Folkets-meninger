import Link from 'next/link';
import { DebateSummaryDraftsClient } from '@/components/admin/debate-summary-drafts-client';
import { ResearchViewTabs } from '@/components/admin/research-view-tabs';
import { requireAdminPage } from '@/lib/admin/gate';
import { listDebateSummaryPackagesForAdmin } from '@/lib/admin/research/debate-summary-drafts';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminDebateDraftsPage({ searchParams }: PageProps) {
  await requireAdminPage(routes.adminResearchDebateDrafts);
  const params = await searchParams;
  const topicId = typeof params.topic_id === 'string' ? params.topic_id.trim() : null;
  const { packages, tableMissing } = await listDebateSummaryPackagesForAdmin({
    researchTopicId: topicId,
  });

  return (
    <div className="space-y-6" lang="nb-NO">
      <div>
        <p className="text-sm text-muted-foreground">
          <Link href={routes.adminResearch} className="text-brand hover:underline">
            Research
          </Link>
          <span aria-hidden> / </span>
          <span className="text-foreground">Debattutkast</span>
        </p>
        <div className="mt-3">
          <ResearchViewTabs active="debatt" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-foreground">Debattutkast til vurdering</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Oppsummerte debattfunn som utkast til blogg, systemgenerert folkets mening og sakskobling.
          Ingenting publiseres uten eksplisitt godkjenning.
        </p>
      </div>

      <DebateSummaryDraftsClient
        initialPackages={packages}
        tableMissing={tableMissing}
        filterTopicId={topicId}
      />

      <Link
        href={routes.adminResearch}
        className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
      >
        ← Tilbake til Research
      </Link>
    </div>
  );
}
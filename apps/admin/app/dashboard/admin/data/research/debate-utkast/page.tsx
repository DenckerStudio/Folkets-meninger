import { DebateSummaryDraftsClient } from '@/components/admin/debate-summary-drafts-client';
import { ResearchLayoutShell } from '@/components/admin/research-layout-shell';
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
    <ResearchLayoutShell active="debatt">
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-foreground">Debattutkast til vurdering</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Oppsummerte debattfunn som utkast til blogg, systemgenerert folkets mening og sakskobling.
            Ingenting publiseres uten eksplisitt godkjenning.
          </p>
        </div>

        <div data-testid="research-debatt-root">
          <DebateSummaryDraftsClient
            initialPackages={packages}
            tableMissing={tableMissing}
            filterTopicId={topicId}
          />
        </div>
      </div>
    </ResearchLayoutShell>
  );
}
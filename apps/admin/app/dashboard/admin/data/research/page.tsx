import AdminOppfangetClient from '../../oppfanget/admin-oppfanget-client';
import RedditSignalsClient from '@/components/admin/reddit-signals-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { parseOppfangetFilters } from '@/lib/admin/oppfanget/query';
import { listOppfangetForAdmin } from '@/lib/admin/oppfanget/service';
import { parseRedditClusterFilters } from '@/lib/reddit-signals/cluster-query';
import { listRedditClustersForAdmin } from '@/lib/reddit-signals/cluster-service';
import { loadRedditLearningStatsForAdmin } from '@/lib/reddit-signals/learning-stats-service';
import {
  isRedditSignalsView,
  isRedditTemaerView,
  parseRedditSignalsFilters,
} from '@/lib/reddit-signals/query';
import { loadRedditSpikeBadgeForAdmin } from '@/lib/reddit-signals/spike-badge-server';
import { listRedditSignalsForAdmin } from '@/lib/reddit-signals/service';
import RedditClustersClient from '@/components/admin/reddit-clusters-client';
import { ResearchLayoutShell } from '@/components/admin/research-layout-shell';
import { expireStaleResearchBriefsThrottled } from '@/lib/admin/research/expire-stale-throttled';
import { enrichOppfangetListResponse } from '@/lib/admin/research/opfanget-pipeline';
import { getLatestResearchBriefsByClusterIds } from '@/lib/admin/research/service';
import { getResearchTopicSnapshotsBySources } from '@/lib/admin/research/topic-service';
import { isOppfangetRedditRow } from '@/lib/admin/oppfanget/types';
import { isResearchWebhookConfigured, getMissingResearchWebhookEnvKeys } from '@/lib/admin/research/webhook-status';
import {
  AdminPlacementOpsToolsSection,
  readOpsToolTabParam,
} from '@/components/admin/ops-tools/admin-placement-ops-tools-section';
import { routes } from '@/lib/routes';
import { getServerSupabase } from '@/lib/supabase-server';
import { ResearchSakssokClient } from '@/components/admin/research-sakssok-client';
import { loadFagmedierFeedStatusForAdmin } from '@/lib/admin/research/fagmedier/service';
import { listSakssokDossiers } from '@/lib/admin/research/sakssok/service';
import {
  sakssokE2eDossier,
  sakssokE2eFactReceipt,
  SAKSSOK_E2E_PROBLEM,
} from '@/lib/admin/research/sakssok/e2e-fixture';
import { resolveResearchHubTab } from '@/lib/admin/research/hub-tab';

export const dynamic = 'force-dynamic';

function isSakssokView(params: Record<string, string | string[] | undefined>): boolean {
  return params.view === 'sakssok';
}

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminResearchPage({ searchParams }: PageProps) {
  await requireAdminPage(routes.adminResearch);

  const params = await searchParams;
  const preview = typeof params.preview === 'string' ? params.preview : undefined;
  const spikeBadge = await loadRedditSpikeBadgeForAdmin(preview);
  const spikeBadgeActive = spikeBadge !== null && spikeBadge.items.length > 0;
  const activeTab = resolveResearchHubTab(params);

  if (isSakssokView(params)) {
    const feed = await loadFagmedierFeedStatusForAdmin();
    const { isSakssokE2eMode } = await import('@/lib/admin/research/sakssok/e2e-mode');
    const useE2eFixture = isSakssokE2eMode();
    const initialRows = useE2eFixture
      ? [
          {
            id: 'e2e-sakssok-dossier',
            problem_statement: SAKSSOK_E2E_PROBLEM,
            status: 'done' as const,
            progress: { phase: 'ferdig' },
            sub_searches: [],
            dossier: sakssokE2eDossier,
            fact_receipt: sakssokE2eFactReceipt,
            error: null,
            blog_draft_slug: null,
            poll_draft_id: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ]
      : await listSakssokDossiers(30).catch(() => []);
    return (
      <ResearchLayoutShell active="sakssok" spikeBadgeActive={spikeBadgeActive} devPreview={preview}>
        <ResearchSakssokClient
          embeddedInResearchShell
          initialRows={initialRows}
          feedStatus={feed.rows.map((row) => ({
            kilde: row.kilde,
            omrade: row.omrade,
            kildetype: row.kildetype,
            status: row.status,
            feilmelding: row.feilmelding,
          }))}
          fagmedierMissing={feed.tableMissing}
        />
      </ResearchLayoutShell>
    );
  }

  if (isRedditTemaerView(params)) {
    const clusterFilters = parseRedditClusterFilters(params);
    const [clusterResult, learningResult] = await Promise.allSettled([
      listRedditClustersForAdmin(clusterFilters, preview),
      loadRedditLearningStatsForAdmin(preview),
    ]);
    const clusterData =
      clusterResult.status === 'fulfilled'
        ? clusterResult.value
        : {
            clusters: [],
            totalClusters: 0,
            filteredTotal: 0,
            unclusteredCount: 0,
            previewFixture: false,
            tableMissing: true,
            tableMissingMessage: 'Kunne ikke hente temaklynger akkurat nå.',
          };
    const { byClusterId: researchTopicsByCluster } = await getResearchTopicSnapshotsBySources({
      clusterIds: clusterData.clusters.map((c) => c.clusterId),
      redditSignalIds: [],
    });
    const learningStats =
      learningResult.status === 'fulfilled'
        ? learningResult.value
        : {
            rows: [],
            viewMissing: false,
            viewMissingMessage: null,
            loadError: true,
            loadErrorMessage: 'Kunne ikke hente statistikk akkurat nå.',
          };
    return (
      <ResearchLayoutShell active="temaer" spikeBadgeActive={spikeBadgeActive} devPreview={preview}>
        <RedditClustersClient
          initialData={clusterData}
          initialFilters={clusterFilters}
          learningStats={learningStats}
          devPreview={preview}
          researchTopicsByCluster={researchTopicsByCluster}
          hideLegacyRedditUi
        />
      </ResearchLayoutShell>
    );
  }

  if (isRedditSignalsView(params)) {
    const signalFilters = parseRedditSignalsFilters(params);
    const signalData = await listRedditSignalsForAdmin(signalFilters, preview);
    const { byRedditSignalId } = await getResearchTopicSnapshotsBySources({
      clusterIds: [],
      redditSignalIds: signalData.rows.map((row) => row.id),
    });
    return (
      <ResearchLayoutShell
        active="oppfanget"
        spikeBadgeActive={spikeBadgeActive}
        devPreview={preview}
        description="Interessesignaler (skjult visning — URL beholdes for bokmerker)."
      >
        <RedditSignalsClient
          initialData={signalData}
          initialFilters={signalFilters}
          devPreview={preview}
          spikeBadge={spikeBadge}
          researchTopicsBySignalId={byRedditSignalId}
          researchWebhooksConfigured={isResearchWebhookConfigured()}
          missingResearchWebhookEnvKeys={getMissingResearchWebhookEnvKeys()}
          hideLegacyRedditUi
          embeddedInShell
        />
      </ResearchLayoutShell>
    );
  }

  const initialOpsTab = readOpsToolTabParam('research', params);
  const aiMinneActive = activeTab === 'ai-minne';

  if (aiMinneActive) {
    return (
      <ResearchLayoutShell active="ai-minne" spikeBadgeActive={spikeBadgeActive} devPreview={preview}>
        <div data-testid="research-ai-minne-root">
          <AdminPlacementOpsToolsSection
            placement="research"
            title="AI-minne (Hindsight)"
            description="Søk i og legg til felles AI-minne for produkt og redaksjon."
            initialTabId={initialOpsTab}
            hideSectionHeader
          />
        </div>
      </ResearchLayoutShell>
    );
  }

  const filters = parseOppfangetFilters(params);
  await expireStaleResearchBriefsThrottled();
  const initialList = await listOppfangetForAdmin(filters, preview);
  const initialData = await enrichOppfangetListResponse(initialList);
  const researchWebhooksConfigured = isResearchWebhookConfigured();
  const missingResearchWebhookEnvKeys = getMissingResearchWebhookEnvKeys();
  const researchBriefsByCluster = await getLatestResearchBriefsByClusterIds(
    initialData.rows.map((row) => row.id),
  );
  const clusterIds = initialData.rows.filter((row) => !isOppfangetRedditRow(row)).map((r) => r.id);
  const redditIds = initialData.rows.filter(isOppfangetRedditRow).map((r) => r.id);
  const { byClusterId: researchTopicsByCluster, byRedditSignalId: researchTopicsByRedditId } =
    await getResearchTopicSnapshotsBySources({
      clusterIds,
      redditSignalIds: redditIds,
    });
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <ResearchLayoutShell
      active="oppfanget"
      spikeBadgeActive={spikeBadgeActive}
      devPreview={preview}
      previewMock={initialData.previewMock}
    >
      <AdminOppfangetClient
        initialData={initialData}
        initialFilters={filters}
        devPreview={preview}
        adminUserId={user?.id}
        initialResearchBriefsByCluster={researchBriefsByCluster}
        initialResearchTopicsByCluster={researchTopicsByCluster}
        initialResearchTopicsByRedditId={researchTopicsByRedditId}
        researchWebhooksConfigured={researchWebhooksConfigured}
        missingResearchWebhookEnvKeys={missingResearchWebhookEnvKeys}
        spikeBadgeActive={spikeBadgeActive}
      />
    </ResearchLayoutShell>
  );
}
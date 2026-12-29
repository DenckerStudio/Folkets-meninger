import AdminOppfangetClient from '../app/dashboard/admin/oppfanget/admin-oppfanget-client';
import AdminArgumentkartClient from '../app/dashboard/admin/data/research/argumentkart/admin-argumentkart-client';
import RedditClustersClient from '@/components/admin/reddit-clusters-client';
import { DebateSummaryDraftsClient } from '@/components/admin/debate-summary-drafts-client';
import { ResearchSakssokClient } from '@/components/admin/research-sakssok-client';
import { ResearchLayoutShell } from '@/components/admin/research-layout-shell';
import {
  AdminPlacementOpsToolsSection,
  readOpsToolTabParam,
} from '@/components/admin/ops-tools/admin-placement-ops-tools-section';
import { buildOppfangetMockList } from '@/lib/admin/oppfanget/mock-data';
import { parseRedditClusterFilters } from '@/lib/reddit-signals/cluster-query';
import type { ResearchLayoutTab } from '@/lib/admin/research/hub-tab';
import {
  buildResearchE2eClusterData,
  buildResearchE2eDebatePackages,
  researchE2eArgumentMapsView,
  researchE2eLearningStats,
  researchE2eSakssokFeedStatus,
  researchE2eSakssokRows,
} from '@/lib/admin/research/e2e-fixtures';

const RESEARCH_E2E_HINDSIGHT_API = '/api/e2e/admin-research-tabs/hindsight';
const RESEARCH_E2E_INTERESSE_API = '/api/e2e/oppfanget/interesse-signaler';

type Params = Record<string, string | string[] | undefined>;

export async function renderResearchE2eHub(active: ResearchLayoutTab, params: Params = {}) {
  const preview = 'fixture' as const;
  const spikeBadgeActive = false;

  switch (active) {
    case 'oppfanget': {
      const initialData = buildOppfangetMockList();
      return (
        <ResearchLayoutShell
          active="oppfanget"
          spikeBadgeActive={spikeBadgeActive}
          devPreview={preview}
          previewMock
        >
          <AdminOppfangetClient
            initialData={initialData}
            initialFilters={{}}
            devPreview="mock"
            researchWebhooksConfigured
            missingResearchWebhookEnvKeys={[]}
            spikeBadgeActive={spikeBadgeActive}
            interesseApiPath={RESEARCH_E2E_INTERESSE_API}
            interesseDefaultExpanded
            interesseCollapsible
            embeddedInE2eHub
          />
        </ResearchLayoutShell>
      );
    }
    case 'temaer': {
      const clusterFilters = parseRedditClusterFilters(params);
      const clusterData = buildResearchE2eClusterData(clusterFilters);
      const learningStats = researchE2eLearningStats;
      return (
        <ResearchLayoutShell active="temaer" spikeBadgeActive={spikeBadgeActive} devPreview={preview}>
          <RedditClustersClient
            initialData={clusterData}
            initialFilters={clusterFilters}
            learningStats={learningStats}
            devPreview={preview}
            researchTopicsByCluster={{}}
            hideLegacyRedditUi
            embeddedInE2eHub
          />
        </ResearchLayoutShell>
      );
    }
    case 'sakssok':
      return (
        <ResearchLayoutShell active="sakssok" spikeBadgeActive={spikeBadgeActive} devPreview={preview}>
          <ResearchSakssokClient
            initialRows={researchE2eSakssokRows}
            feedStatus={researchE2eSakssokFeedStatus}
            fagmedierMissing={false}
            embeddedInResearchShell
          />
        </ResearchLayoutShell>
      );
    case 'debatt':
      return (
        <ResearchLayoutShell active="debatt" spikeBadgeActive={spikeBadgeActive}>
          <div data-testid="research-debatt-root">
            <DebateSummaryDraftsClient
              initialPackages={buildResearchE2eDebatePackages()}
              tableMissing={false}
            />
          </div>
        </ResearchLayoutShell>
      );
    case 'ai-minne': {
      const initialOpsTab = readOpsToolTabParam('research', params);
      return (
        <ResearchLayoutShell active="ai-minne" spikeBadgeActive={spikeBadgeActive} devPreview={preview}>
          <div data-testid="research-ai-minne-root">
            <AdminPlacementOpsToolsSection
              placement="research"
              title="AI-minne (Hindsight)"
              description="Søk i og legg til felles AI-minne for produkt og redaksjon."
              initialTabId={initialOpsTab}
              hideSectionHeader
              hindsightApiBase={RESEARCH_E2E_HINDSIGHT_API}
            />
          </div>
        </ResearchLayoutShell>
      );
    }
    case 'argumentkart':
      return (
        <ResearchLayoutShell active="argumentkart" spikeBadgeActive={spikeBadgeActive}>
          <div data-testid="research-argumentkart-root">
            <AdminArgumentkartClient initialView={researchE2eArgumentMapsView} embeddedInShell />
          </div>
        </ResearchLayoutShell>
      );
    default: {
      const _never: never = active;
      return _never;
    }
  }
}
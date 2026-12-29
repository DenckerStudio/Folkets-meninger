import type { DebateSummaryPackageRow } from '@/lib/admin/research/debate-summary-drafts';
import type { AdminResearchArgumentMapsView } from '@/lib/admin/research/argument-maps/types';
import type { SakssokFeedStatusRow } from '@/components/admin/motion/sakssok-source-overview';
import type { RedditClusterListFilters } from '@/lib/reddit-signals/cluster-types';
import { buildRedditSignalsFixtureList } from '@/lib/reddit-signals/mock-fixture';
import {
  aggregateRedditClusters,
  countUnclusteredSignals,
} from '@/lib/reddit-signals/cluster-aggregate';
import {
  filterRedditClusters,
  sortRedditClusters,
} from '@/lib/reddit-signals/cluster-sort-filter';
import { buildRedditLearningStatsFixture } from '@/lib/reddit-signals/learning-stats-fixture';
import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import {
  sakssokE2eDossier,
  sakssokE2eFactReceipt,
  SAKSSOK_E2E_PROBLEM,
} from '@/lib/admin/research/sakssok/e2e-fixture';

export function buildResearchE2eClusterData(filters: RedditClusterListFilters) {
  const { rows } = buildRedditSignalsFixtureList();
  const allClusters = aggregateRedditClusters(rows);
  const filtered = filterRedditClusters(allClusters, filters);
  return {
    clusters: sortRedditClusters(filtered, filters.sort),
    totalClusters: allClusters.length,
    filteredTotal: filtered.length,
    unclusteredCount: countUnclusteredSignals(rows),
    previewFixture: true,
    tableMissing: false,
    tableMissingMessage: null,
  };
}

export const researchE2eLearningStats = {
  rows: buildRedditLearningStatsFixture(),
  viewMissing: false,
  viewMissingMessage: null,
  loadError: false,
  loadErrorMessage: null,
};

export const researchE2eSakssokRows = [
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
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-21T14:30:00.000Z',
  },
];

export const researchE2eSakssokFeedStatus: SakssokFeedStatusRow[] = [
  {
    kilde: 'Lovdata',
    omrade: 'Regelverk',
    kildetype: 'etat',
    status: 'ok',
    feilmelding: null,
  },
  {
    kilde: 'Stortinget',
    omrade: 'Saker',
    kildetype: 'etat',
    status: 'ok',
    feilmelding: null,
  },
  {
    kilde: 'Transportøkonomisk institutt',
    omrade: 'Fagfelt',
    kildetype: 'fagmedium',
    status: 'ok',
    feilmelding: null,
  },
];

export function buildResearchE2eDebatePackages(): DebateSummaryPackageRow[] {
  const packageId = 'e2e-debate-pkg-1';
  const now = '2026-11-18T12:00:00.000Z';
  return [
    {
      id: packageId,
      research_topic_id: 'e2e-topic-1',
      reddit_signal_id: null,
      period_start: '2026-11-01',
      period_end: '2026-11-14',
      standpoints: { for: 2, mot: 2 },
      updated_at: now,
      topic_title: 'Selvkjørende biler på norske veier',
      signal_title: null,
      drafts: [
        {
          id: 'e2e-debate-draft-blog',
          package_id: packageId,
          draft_kind: 'blog',
          review_status: 'draft',
          published: false,
          source_label: DEBATE_SUMMARY_SOURCE_LABEL,
          author_kind: 'system',
          title: 'Debattoppsummering: FSD i Norge',
          excerpt: 'Korte punkter fra kilder og kommentarer — ikke publisert.',
          body_md: '## Sakgrunn\nUtkast generert for E2E.\n\n- Punkt én\n- Punkt to',
          slug: 'e2e-debatt-fsd',
          cms_post_id: null,
          cms_slug: null,
          opinion_stance: null,
          opinion_points: [],
          suggested_saker: [],
          sak_link_status: 'pending',
          accepted_issue_id: null,
          published_opinion_id: null,
          updated_at: now,
        },
      ],
    },
  ];
}

export const researchE2eArgumentMapsView: AdminResearchArgumentMapsView = {
  ready: true,
  tableMissing: false,
  themes: ['Selvkjørende biler'],
  weekOptions: ['2026-11-17'],
  selectedTheme: 'Selvkjørende biler',
  selectedWeekStart: '2026-11-17',
  weeklySummaryTableMissing: false,
  weeklySummary: {
    isoWeek: '2026-W47',
    summary:
      'Flere kilder diskuterer krav til dokumentasjon før godkjenning av FSD. Motstanden peker på ansvar ved feil.',
    generatedAt: '2026-11-21T08:00:00.000Z',
    published: false,
  },
  map: {
    id: 'e2e-arg-map-1',
    theme: 'Selvkjørende biler',
    issueId: '103200',
    weekStart: '2026-11-17',
    argumentsFor: [
      {
        argument: 'Kan redusere menneskelige feil når fører følger med.',
        innleggCount: 12,
        delta: 2,
        sources: [
          {
            title: 'Elbil24 om FSD',
            url: 'https://www.elbil24.no/test/fsd-stotte',
            sourceType: 'ekstern',
          },
        ],
      },
    ],
    argumentsAgainst: [
      {
        argument: 'Mangler dokumentasjon for norske vær- og veiforhold.',
        innleggCount: 9,
        delta: -1,
        sources: [
          {
            title: 'Vegvesen om godkjenning',
            url: 'https://www.vegvesen.no/test/fsd-kritikk',
            sourceType: 'innstilling',
          },
        ],
      },
    ],
    suggestedIssues: [
      {
        issueId: '103200',
        reason: 'Relatert lovforslag om typegodkjenning.',
      },
    ],
    suggestedQuestions: [
      {
        question: 'Bør Norge tillate FSD på offentlig vei uten ny typegodkjenning?',
        reason: 'Høy aktivitet i kilder denne uken.',
      },
    ],
    sourceCounts: {
      horingssvar: 4,
      stortinget: 3,
      rss: 8,
      kommentarer: 6,
    },
    model: 'e2e-fixture',
    runId: 'run-e2e-1',
    updatedAt: '2026-11-21T09:00:00.000Z',
  },
};
import type { AdminEmbeddingCoverage } from '@/lib/admin/embeddings/coverage';
import type { AdminKildeOverview } from '@/lib/admin/kilder/overview';
import type {
  DatakilderIndeksEmbedQueuePayload,
  DatakilderIndeksIngestionPayload,
  DatakilderIndeksMeilisearchPayload,
} from '@/lib/admin/datakilder-indeks/types';

export const adminDatakilderIndeksE2eKilder: AdminKildeOverview = {
  ready: true,
  generatedAt: '2026-12-28T12:00:00.000Z',
  lastChunkAt: '2026-12-27T18:00:00.000Z',
  lastIssueDocumentFetchAt: '2026-12-27T17:00:00.000Z',
  lastHearingDocumentUpdateAt: '2026-12-27T16:00:00.000Z',
  ragBySourceType: [
    {
      sourceType: 'stortinget_sak',
      corpus: 'stortinget_sak',
      documentCount: 1200,
      chunkCount: 54000,
      chunks7d: 400,
      chunks30d: 1800,
      chunks90d: 5200,
      lastChunkAt: '2026-12-27T18:00:00.000Z',
    },
  ],
  captureBySourceType: [
    {
      sourceType: 'news_rss',
      sourceCount: 88,
      sources7d: 12,
      sources30d: 40,
      sources90d: 70,
      lastFetchedAt: '2026-12-27T10:00:00.000Z',
    },
  ],
};

export const adminDatakilderIndeksE2eEmbeddings: AdminEmbeddingCoverage = {
  ready: true,
  generatedAt: '2026-12-28T12:00:00.000Z',
  legacy: null,
  v2: {
    dimension: 1024,
    ready: 50000,
    pending: 120,
    failed: 3,
    missingVector: 0,
    models: [{ modelTag: 'bge-m3', chunkCount: 50000 }],
    lastRunAt: '2026-12-27T20:00:00.000Z',
  },
  issues: {
    total: 2400,
    withChunks: 2350,
    withoutChunks: 50,
    shareWithoutChunks: 50 / 2400,
  },
  backlogHealth: { pending_v2_total: 120 },
};

export const adminDatakilderIndeksE2eMeilisearch: DatakilderIndeksMeilisearchPayload = {
  status: 'ready',
  hostConfigured: true,
  lastSyncAt: '2026-12-28T08:00:00.000Z',
  indexes: [
    {
      indexUid: 'fm_tverrsok',
      label: 'Tverrsøk',
      numberOfDocuments: 12000,
      isIndexing: false,
      updatedAt: '2026-12-28T08:00:00.000Z',
      statsLoadFailed: false,
    },
    {
      indexUid: 'stortinget_issues',
      label: 'Stortingssaker',
      numberOfDocuments: 2400,
      isIndexing: false,
      updatedAt: '2026-12-28T07:30:00.000Z',
      statsLoadFailed: false,
    },
    {
      indexUid: 'blog_posts',
      label: 'Blogginnlegg',
      numberOfDocuments: 42,
      isIndexing: false,
      updatedAt: '2026-12-28T06:00:00.000Z',
      statsLoadFailed: false,
    },
  ],
};

export const adminDatakilderIndeksE2eIngestion: DatakilderIndeksIngestionPayload = {
  status: 'ready',
  services: [
    {
      id: 'changedetection',
      label: 'Endringsdeteksjon',
      status: 'healthy',
      message: null,
      latencyMs: 30,
      adminUrl: 'https://changedetection.example.test',
    },
    {
      id: 'crawl4ai',
      label: 'Crawl4AI',
      status: 'healthy',
      message: null,
      latencyMs: 18,
      adminUrl: null,
    },
    {
      id: 'searxng',
      label: 'SearXNG',
      status: 'healthy',
      message: null,
      latencyMs: 52,
      adminUrl: null,
    },
    {
      id: 'docling',
      label: 'Docling',
      status: 'down',
      message: 'Tidsavbrudd',
      latencyMs: null,
      adminUrl: null,
    },
  ],
  changedetectionWatches: [
    {
      uuid: 'watch-e2e-1',
      title: 'Regjeringen.no – pressemeldinger',
      url: 'https://www.regjeringen.no/rss',
      lastChecked: '2026-12-28T07:00:00.000Z',
      lastChanged: '2026-12-20T12:00:00.000Z',
    },
  ],
  recentCrawlErrors: [
    {
      id: 'hd-e2e-1',
      kind: 'hearing_document',
      title: 'Høringsnotat – eksempel',
      status: 'failed',
      errorMessage: 'Docling timeout',
      updatedAt: '2026-12-27T22:00:00.000Z',
    },
  ],
  crawlErrorsStatus: 'ready',
  crawlErrorsMessage: null,
  warnings: ['Docling svarer ikke eller feiler.'],
};

export const adminDatakilderIndeksE2eEmbedQueue: DatakilderIndeksEmbedQueuePayload = {
  status: 'ready',
  pipelineHealthError: false,
  queue: {
    id: 'ollama-embed-cpu',
    label: 'Embedding-tjeneste',
    configured: true,
    available: true,
    latencyMs: 24,
    embeddingQueuePending: 120,
  },
};
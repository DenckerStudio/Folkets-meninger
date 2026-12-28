export type IngestionServiceId = 'changedetection' | 'crawl4ai' | 'searxng' | 'docling';

export type IngestionServiceStatus = 'not_configured' | 'healthy' | 'degraded' | 'down';

export type IngestionServiceRow = {
  id: IngestionServiceId;
  label: string;
  status: IngestionServiceStatus;
  message: string | null;
  latencyMs: number | null;
  adminUrl: string | null;
};

export type ChangedetectionWatchRow = {
  uuid: string;
  title: string;
  url: string;
  lastChecked: string | null;
  lastChanged: string | null;
};

export type CrawlErrorRow = {
  id: string;
  kind: 'hearing_document' | 'issue_document';
  title: string;
  status: string;
  errorMessage: string | null;
  updatedAt: string | null;
};

export type DatakilderIndeksIngestionPayload = {
  status: 'ready' | 'partial';
  services: IngestionServiceRow[];
  changedetectionWatches: ChangedetectionWatchRow[];
  recentCrawlErrors: CrawlErrorRow[];
  warnings: string[];
};

export type MeilisearchIndexOverviewRow = {
  indexUid: string;
  label: string;
  numberOfDocuments: number;
  isIndexing: boolean;
  updatedAt: string | null;
};

export type DatakilderIndeksMeilisearchPayload =
  | { status: 'not_configured'; message: string }
  | {
      status: 'ready';
      hostConfigured: true;
      indexes: MeilisearchIndexOverviewRow[];
      lastSyncAt: string | null;
    }
  | { status: 'error'; message: string };

export type EmbedQueueRow = {
  id: 'ollama-embed-cpu';
  label: string;
  configured: boolean;
  available: boolean;
  latencyMs: number | null;
  embeddingQueuePending: number;
};

export type DatakilderIndeksEmbedQueuePayload = {
  status: 'ready' | 'not_configured';
  queue: EmbedQueueRow | null;
};
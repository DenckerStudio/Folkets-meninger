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

export type CrawlErrorsLoadStatus = 'ready' | 'error' | 'not_configured';

export type DatakilderIndeksIngestionPayload = {
  status: 'ready' | 'partial';
  services: IngestionServiceRow[];
  changedetectionWatches: ChangedetectionWatchRow[];
  recentCrawlErrors: CrawlErrorRow[];
  crawlErrorsStatus: CrawlErrorsLoadStatus;
  crawlErrorsMessage: string | null;
  warnings: string[];
};

export type MeilisearchIndexOverviewRow = {
  indexUid: string;
  label: string;
  numberOfDocuments: number;
  isIndexing: boolean;
  updatedAt: string | null;
  /** true når statistikk for denne indeksen ikke kunne hentes */
  statsLoadFailed: boolean;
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
  /** null når pipeline-kø ikke kunne leses */
  embeddingQueuePending: number | null;
};

export type DatakilderIndeksEmbedQueuePayload =
  | { status: 'not_configured'; queue: null }
  | {
      status: 'ready';
      queue: EmbedQueueRow;
      pipelineHealthError: false;
    }
  | {
      status: 'ready';
      queue: EmbedQueueRow;
      pipelineHealthError: true;
      message: string;
    };
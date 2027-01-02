import type { AdminEmbeddingCoverage } from '@/lib/admin/embeddings/coverage';
import type {
  DatakilderIndeksEmbedQueuePayload,
  DatakilderIndeksIngestionPayload,
  DatakilderIndeksMeilisearchPayload,
} from './types';

export type DatakilderRead<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

export function measuredCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function summarizeIngestion(load: DatakilderRead<DatakilderIndeksIngestionPayload>) {
  if (load.status !== 'ready') return null;
  const data = load.data;
  return {
    partial: data.status === 'partial',
    checked: data.services.length,
    healthy: data.services.filter((row) => row.status === 'healthy').length,
    down: data.services.filter((row) => row.status === 'down').length,
    degraded: data.services.filter((row) => row.status === 'degraded').length,
    notConfigured: data.services.filter((row) => row.status === 'not_configured').length,
    followUp: data.services.filter((row) => row.status !== 'healthy'),
    // The API returns a limited recent-error list, not an all-time error counter.
    recentErrors: data.crawlErrorsStatus === 'ready' ? data.recentCrawlErrors.length : null,
    crawlErrorsStatus: data.crawlErrorsStatus,
    warningCount: data.warnings.length,
  };
}

export function summarizeV2Coverage(data: AdminEmbeddingCoverage) {
  if (!data.ready || !data.v2) return null;
  // These measures may overlap. Never add missing vectors to pending or failed.
  return {
    ready: measuredCount(data.v2.ready),
    pending: measuredCount(data.v2.pending),
    failed: measuredCount(data.v2.failed),
    missingVector: measuredCount(data.v2.missingVector),
    withoutChunks: measuredCount(data.issues?.withoutChunks),
  };
}

export type EmbedQueueSummary = {
  state: 'loading' | 'error' | 'not_configured' | 'ready';
  service: 'unknown' | 'available' | 'unavailable';
  pending: number | null;
  queueMessage: string | null;
};

export function summarizeEmbedQueue(load: DatakilderRead<DatakilderIndeksEmbedQueuePayload>): EmbedQueueSummary {
  if (load.status === 'loading') return { state: 'loading', service: 'unknown', pending: null, queueMessage: 'Laster kømåling …' };
  if (load.status === 'error') return { state: 'error', service: 'unknown', pending: null, queueMessage: load.message };
  if (load.data.status === 'not_configured') {
    return { state: 'not_configured', service: 'unknown', pending: null, queueMessage: 'Tekstvektortjenesten er ikke konfigurert.' };
  }
  const data = load.data;
  if (!data.queue.configured) return { state: 'not_configured', service: 'unknown', pending: null, queueMessage: 'Tekstvektortjenesten er ikke konfigurert.' };
  const pending = data.pipelineHealthError ? null : measuredCount(data.queue.embeddingQueuePending);
  return {
    state: 'ready',
    service: data.queue.available ? 'available' : 'unavailable',
    pending,
    queueMessage: data.pipelineHealthError ? data.message : pending === null ? 'Ingen kømåling tilgjengelig.' : null,
  };
}

export function summarizeMeilisearch(load: DatakilderRead<DatakilderIndeksMeilisearchPayload>) {
  if (load.status !== 'ready' || load.data.status !== 'ready') return null;
  const indexes = load.data.indexes;
  const measured = indexes.filter((row) => !row.statsLoadFailed);
  const lastMeasuredAt = measured.reduce<string | null>((latest, row) => {
    if (!row.updatedAt || !Number.isFinite(Date.parse(row.updatedAt))) return latest;
    return !latest || Date.parse(row.updatedAt) > Date.parse(latest) ? row.updatedAt : latest;
  }, null);
  return {
    total: indexes.length,
    measured: measured.length,
    failed: indexes.length - measured.length,
    indexing: measured.length ? measured.filter((row) => row.isIndexing).length : null,
    lastSyncAt: lastMeasuredAt,
  };
}

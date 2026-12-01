import { enqueueEmbeddingV2Ingest } from '@/lib/embedding-v2/ingest-queue-core';
import { isEmbeddingV2IngestConfigured } from '@/lib/embedding-v2/resolve-ingest-embed-url';
import { getServiceSupabase } from '@/lib/supabase';

export const PIPELINE_EMBEDDING_CATCHUP_CONCURRENCY = 4;

export type PipelineCatchupResult = {
  /** v2 ingest-writer (EMBED_BACKFILL_URL / EMBED_QUERY_URL) er konfigurert. */
  embeddingsConfigured: boolean;
  /** Minst én sak ble lagt i v2-ingest-køen. */
  embeddings: boolean;
  health: boolean;
  embeddingsIssuesTriggered: number;
};

function supabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

export function isEmbeddingsCatchupConfigured(): boolean {
  return isEmbeddingV2IngestConfigured() && supabaseConfigured();
}

async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) {
    return;
  }
  let nextIndex = 0;
  const poolSize = Math.min(limit, items.length);
  const runners = Array.from({ length: poolSize }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      await worker(items[index]);
    }
  });
  await Promise.all(runners);
}

export type EmbeddingCatchupDeps = {
  enqueueIngest?: (issueId: string) => void | Promise<void>;
};

/** Kø v2 fast-lane nudge per sak (bounded concurrency; delt Ollama). */
export async function runEmbeddingCatchupIngest(
  issueIds: readonly string[],
  deps: EmbeddingCatchupDeps = {},
): Promise<void> {
  if (!isEmbeddingsCatchupConfigured() || issueIds.length === 0) {
    return;
  }

  const enqueue = deps.enqueueIngest ?? enqueueEmbeddingV2Ingest;

  await runWithConcurrency(
    issueIds,
    PIPELINE_EMBEDDING_CATCHUP_CONCURRENCY,
    async (issueId) => {
      await Promise.resolve(enqueue(issueId));
    },
  );
}

export async function preparePipelineCatchup(): Promise<{
  result: PipelineCatchupResult;
  embeddingIssueIds: string[];
}> {
  const embeddingsConfigured = isEmbeddingsCatchupConfigured();
  const healthUrl = process.env.N8N_PIPELINE_HEALTH_WEBHOOK_URL?.trim();

  let embeddingIssueIds: string[] = [];
  if (embeddingsConfigured) {
    const service = getServiceSupabase();
    const { listPendingEmbeddingV2IssueIds } = await import('@/lib/embedding-v2/pending-issues');
    embeddingIssueIds = await listPendingEmbeddingV2IssueIds(service, 40);
  }

  if (healthUrl) {
    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), 5_000);
    void fetch(healthUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      signal: controller.signal,
    })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        console.warn('[n8n] Pipeline health webhook failed:', err);
      })
      .finally(() => clearTimeout(abortTimer));
  }

  const embeddingsIssuesTriggered = embeddingIssueIds.length;

  return {
    embeddingIssueIds,
    result: {
      embeddingsConfigured,
      embeddings: embeddingsIssuesTriggered > 0,
      health: Boolean(healthUrl),
      embeddingsIssuesTriggered,
    },
  };
}
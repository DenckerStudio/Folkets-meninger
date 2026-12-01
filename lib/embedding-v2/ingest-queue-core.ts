import { hostname } from 'node:os';
import {
  createBackfillSupabase,
  type BackfillSupabase,
} from '@/lib/backfill-embedding-v2/supabase-client';
import { EMBEDDING_V2_INGEST_MAX_BATCHES_PER_NUDGE } from '@/lib/embedding-v2/ingest-constants';
import type { IngestBatchResult, RunIngestBatchesDeps } from '@/lib/embedding-v2/run-ingest-batches';
import { isEmbeddingV2IngestConfigured } from '@/lib/embedding-v2/resolve-ingest-embed-url';

/** Deler Ollama med backfill — én kjøring om gangen fra fm-web. */
export const EMBEDDING_V2_INGEST_MAX_IN_FLIGHT = 1;

const pendingNudges = new Set<string>();
let inFlight = 0;
let pumpScheduled = false;

function buildIngestWorkerId(): string {
  const host = hostname().replace(/\s+/g, '-');
  return `fm-web-ingest@${host}:${process.pid}`;
}

export type EmbeddingV2IngestQueueDeps = {
  maxBatches?: number;
  runBatches?: (deps: RunIngestBatchesDeps) => Promise<IngestBatchResult>;
  /** Kun tester: erstatter env-basert Supabase-oppslag. */
  resolveSupabase?: () => BackfillSupabase | null;
};

function resolveSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createBackfillSupabase(url, key);
}

function schedulePump(deps: EmbeddingV2IngestQueueDeps): void {
  if (pumpScheduled) return;
  pumpScheduled = true;
  queueMicrotask(() => {
    pumpScheduled = false;
    void pumpQueue(deps);
  });
}

async function resolveDefaultRunBatches(): Promise<
  (deps: RunIngestBatchesDeps) => Promise<IngestBatchResult>
> {
  const { runEmbeddingV2IngestBatches } = await import('@/lib/embedding-v2/run-ingest-batches');
  return runEmbeddingV2IngestBatches;
}

async function pumpQueue(deps: EmbeddingV2IngestQueueDeps): Promise<void> {
  if (!isEmbeddingV2IngestConfigured()) {
    pendingNudges.clear();
    return;
  }

  while (inFlight < EMBEDDING_V2_INGEST_MAX_IN_FLIGHT && pendingNudges.size > 0) {
    const issueHint = pendingNudges.values().next().value as string | undefined;
    if (issueHint) {
      pendingNudges.delete(issueHint);
    }

    const supabase = deps.resolveSupabase?.() ?? resolveSupabase();
    if (!supabase) {
      console.warn('[embedding-v2] Supabase ikke konfigurert — hopper over ingest-kø');
      pendingNudges.clear();
      return;
    }

    inFlight += 1;
    const runBatches = deps.runBatches ?? (await resolveDefaultRunBatches());
    const maxBatches = deps.maxBatches ?? EMBEDDING_V2_INGEST_MAX_BATCHES_PER_NUDGE;

    try {
      const result = await runBatches({
        supabase,
        workerId: buildIngestWorkerId(),
        maxBatches,
        lane: 'fast',
      });
      if (result.batches === 0 && pendingNudges.size === 0) {
        if (issueHint && issueHint !== '*') {
          console.info(
            `[embedding-v2] ingen chunks å claime (hint issue=${issueHint}) — backfill-worker dekker køen`,
          );
        }
      }
    } catch (err) {
      console.warn('[embedding-v2] ingest-batch feilet:', err);
    } finally {
      inFlight -= 1;
      if (pendingNudges.size > 0) {
        schedulePump(deps);
      }
    }
  }
}

/**
 * Kø en fast-lane nudge mot v2-køen (bge-m3 / save_embeddings_v2). Samme lane/lease som backfill-skriptet.
 */
export function enqueueEmbeddingV2Ingest(
  stortingetIssueId?: string,
  deps: EmbeddingV2IngestQueueDeps = {},
): void {
  if (!isEmbeddingV2IngestConfigured()) {
    return;
  }

  const key = stortingetIssueId?.trim() || '*';
  pendingNudges.add(key);
  schedulePump(deps);
}

/** Test-hjelp: vent til køen er tømt. */
export async function drainEmbeddingV2IngestQueue(
  deps: EmbeddingV2IngestQueueDeps = {},
): Promise<void> {
  const deadline = Date.now() + 15_000;
  while ((pendingNudges.size > 0 || inFlight > 0) && Date.now() < deadline) {
    await pumpQueue(deps);
    if (pendingNudges.size > 0 || inFlight > 0) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }
}

export function resetEmbeddingV2IngestQueueForTests(): void {
  pendingNudges.clear();
  inFlight = 0;
  pumpScheduled = false;
}
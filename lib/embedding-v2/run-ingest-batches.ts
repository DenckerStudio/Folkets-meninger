import 'server-only';

import { buildSaveRows, type EmbedRow } from '@/lib/backfill-embedding-v2/embed-batch';
import { fetchEmbedBatchForEndpoint } from '@/lib/backfill-embedding-v2/embed-provider';
import type { ResolvedEndpoint } from '@/lib/backfill-embedding-v2/endpoints';
import { resolveEmbeddingV2ModelTag } from '@/lib/backfill-embedding-v2/provider';
import { releaseWorkerClaims } from '@/lib/backfill-embedding-v2/worker';
import type { BackfillSupabase } from '@/lib/backfill-embedding-v2/supabase-client';
import {
  EMBEDDING_V2_INGEST_BATCH,
  EMBEDDING_V2_INGEST_LEASE_SECONDS,
  EMBEDDING_V2_INGEST_MAX_BATCHES_PER_NUDGE,
} from '@/lib/embedding-v2/ingest-constants';
import { resolveIngestEmbedUrl } from '@/lib/embedding-v2/resolve-ingest-embed-url';

export {
  EMBEDDING_V2_INGEST_BATCH,
  EMBEDDING_V2_INGEST_LEASE_SECONDS,
  EMBEDDING_V2_INGEST_MAX_BATCHES_PER_NUDGE,
} from '@/lib/embedding-v2/ingest-constants';

export type ClaimedChunk = {
  id: string;
  content: string;
  chunk_index: number;
  issue_id: string | null;
};

export type IngestBatchResult = {
  batches: number;
  saved: number;
  claimed: number;
};

export function buildIngestEmbedEndpoint(embedUrl: string): ResolvedEndpoint {
  const modelTag = resolveEmbeddingV2ModelTag({
    provider: 'ollama',
    envModelTag: process.env.EMBED_BACKFILL_MODEL_TAG,
  });
  return {
    name: 'fm-web-ingest',
    provider: 'ollama',
    url: embedUrl,
    lanes: ['fast', 'background'],
    batch: EMBEDDING_V2_INGEST_BATCH,
    modelTag,
    primary: true,
    apiModel: (process.env.EMBED_BACKFILL_MODEL ?? process.env.EMBED_QUERY_MODEL ?? 'bge-m3').trim(),
  };
}

export type RunIngestBatchesDeps = {
  supabase: BackfillSupabase;
  workerId: string;
  maxBatches: number;
  lane?: 'fast' | 'background';
  endpoint?: ResolvedEndpoint;
  embedHttpTimeoutMs?: number;
};

export async function runEmbeddingV2IngestBatches(
  deps: RunIngestBatchesDeps,
): Promise<IngestBatchResult> {
  const embedUrl = deps.endpoint?.url ?? resolveIngestEmbedUrl();
  if (!embedUrl) {
    return { batches: 0, saved: 0, claimed: 0 };
  }

  const endpoint = deps.endpoint ?? buildIngestEmbedEndpoint(embedUrl);
  const lane = deps.lane ?? 'fast';
  const httpTimeoutMs =
    deps.embedHttpTimeoutMs ??
    (Number(process.env.EMBED_BACKFILL_HTTP_TIMEOUT_MS ?? '60000') || 60_000);

  let batches = 0;
  let saved = 0;
  let claimed = 0;

  try {
    while (batches < deps.maxBatches) {
      const { data: claimedRows, error: claimError } = await deps.supabase.rpc(
        'n8n_claim_chunks_missing_v2',
        {
          p_lane: lane,
          p_limit: endpoint.batch,
          p_worker: deps.workerId,
          p_lease_s: EMBEDDING_V2_INGEST_LEASE_SECONDS,
        },
      );

      if (claimError) {
        console.warn('[embedding-v2] claim feilet:', claimError.message);
        break;
      }

      const rows = (claimedRows ?? []) as ClaimedChunk[];
      if (rows.length === 0) {
        break;
      }

      claimed += rows.length;
      const embedRows: EmbedRow[] = rows.map((r) => ({ id: r.id, content: r.content }));

      const { vectors, reportedModel } = await fetchEmbedBatchForEndpoint(endpoint, embedRows, {
        httpTimeoutMs,
      });

      const modelTag = resolveEmbeddingV2ModelTag({
        provider: endpoint.provider,
        cliModelTag: endpoint.modelTag,
        apiReportedModel: reportedModel,
      });

      const savePayload = buildSaveRows(embedRows, vectors);
      const { data: saveResult, error: saveError } = await deps.supabase.rpc('save_embeddings_v2', {
        p_rows: savePayload,
        p_model: modelTag,
        p_force: false,
        p_worker: deps.workerId,
        p_lease_s: EMBEDDING_V2_INGEST_LEASE_SECONDS,
      });

      if (saveError) {
        console.warn('[embedding-v2] lagring feilet:', saveError.message);
        break;
      }

      batches += 1;
      saved += typeof saveResult?.saved === 'number' ? saveResult.saved : 0;
    }
  } finally {
    await releaseWorkerClaims(deps.supabase, deps.workerId);
  }

  return { batches, saved, claimed };
}
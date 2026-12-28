import 'server-only';

import { ollamaTagsUrl } from '@/lib/byok/ollama';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import { normalizePipelineHealth } from '@/lib/n8n/pipeline-health';
import { getServiceSupabase } from '@/lib/supabase';
import type { DatakilderIndeksEmbedQueuePayload } from '@/lib/admin/datakilder-indeks/types';

type OllamaTagsResponse = { models?: Array<{ name?: string }> };

async function probeEmbedCpu(
  fetchImpl: FetchFn,
): Promise<DatakilderIndeksEmbedQueuePayload | null> {
  const embedBase = (process.env.EMBED_BACKFILL_URL ?? process.env.EMBED_QUERY_URL ?? '').trim();
  if (!embedBase) {
    return null;
  }

  const tagsUrl = ollamaTagsUrl(embedBase);
  let available = false;
  let latencyMs: number | null = null;

  if (tagsUrl) {
    const started = Date.now();
    const result = await fetchJsonWithTimeout<OllamaTagsResponse>(
      tagsUrl,
      { method: 'GET', headers: { Accept: 'application/json' } },
      fetchImpl,
      4_000,
    );
    if (result.ok) {
      available = true;
      latencyMs = Date.now() - started;
    }
  }

  let embeddingQueuePending: number | null = 0;
  let pipelineHealthError = false;

  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    try {
      const service = getServiceSupabase();
      const { data, error } = await service.rpc('n8n_pipeline_health');
      if (error) {
        embeddingQueuePending = null;
        pipelineHealthError = true;
      } else {
        embeddingQueuePending = normalizePipelineHealth(data).pendingChunks;
      }
    } catch {
      embeddingQueuePending = null;
      pipelineHealthError = true;
    }
  } else {
    embeddingQueuePending = null;
    pipelineHealthError = true;
  }

  const queue = {
    id: 'ollama-embed-cpu' as const,
    label: 'Embedding-tjeneste',
    configured: true,
    available,
    latencyMs,
    embeddingQueuePending,
  };

  if (pipelineHealthError) {
    return {
      status: 'ready',
      queue,
      pipelineHealthError: true,
      message: 'Kunne ikke lese ventende tekstbiter fra pipeline-køen.',
    };
  }

  return { status: 'ready', queue, pipelineHealthError: false };
}

export async function loadDatakilderIndeksEmbedQueue(
  fetchImpl: FetchFn = fetch,
): Promise<DatakilderIndeksEmbedQueuePayload> {
  const result = await probeEmbedCpu(fetchImpl);
  if (!result) {
    return { status: 'not_configured', queue: null };
  }
  return result;
}
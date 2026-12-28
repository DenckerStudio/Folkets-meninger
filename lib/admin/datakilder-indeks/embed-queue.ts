import 'server-only';

import { ollamaTagsUrl } from '@/lib/byok/ollama';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import { normalizePipelineHealth } from '@/lib/n8n/pipeline-health';
import { getServiceSupabase } from '@/lib/supabase';
import type { DatakilderIndeksEmbedQueuePayload } from '@/lib/admin/datakilder-indeks/types';

type OllamaTagsResponse = { models?: Array<{ name?: string }> };

async function probeEmbedCpu(
  fetchImpl: FetchFn,
): Promise<DatakilderIndeksEmbedQueuePayload['queue']> {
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

  let embeddingQueuePending = 0;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    try {
      const service = getServiceSupabase();
      const { data } = await service.rpc('n8n_pipeline_health');
      embeddingQueuePending = normalizePipelineHealth(data).pendingChunks;
    } catch {
      embeddingQueuePending = 0;
    }
  }

  return {
    id: 'ollama-embed-cpu',
    label: 'ollama-embed-cpu',
    configured: true,
    available,
    latencyMs,
    embeddingQueuePending,
  };
}

export async function loadDatakilderIndeksEmbedQueue(
  fetchImpl: FetchFn = fetch,
): Promise<DatakilderIndeksEmbedQueuePayload> {
  const queue = await probeEmbedCpu(fetchImpl);
  if (!queue) {
    return { status: 'not_configured', queue: null };
  }
  return { status: 'ready', queue };
}
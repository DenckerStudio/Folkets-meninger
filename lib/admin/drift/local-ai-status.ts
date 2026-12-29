import 'server-only';

import { isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import { ollamaTagsUrl } from '@/lib/byok/ollama';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import { normalizePipelineHealth } from '@/lib/n8n/pipeline-health';
import { getServiceSupabase } from '@/lib/supabase';
import type { DriftLocalAiModelRow, DriftLocalAiPayload } from '@/lib/admin/drift/types';

type OllamaTagsResponse = { models?: Array<{ name?: string }> };

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

async function probeLlamaCppHealth(
  baseUrl: string,
  fetchImpl: FetchFn,
): Promise<{ available: boolean; latencyMs: number | null }> {
  const started = Date.now();
  const healthUrl = joinUrl(baseUrl, '/health');
  const health = await fetchJsonWithTimeout<unknown>(
    healthUrl,
    { method: 'GET', headers: { Accept: 'application/json' } },
    fetchImpl,
    4_000,
  );
  if (health.ok) {
    return { available: true, latencyMs: Date.now() - started };
  }

  const modelsUrl = joinUrl(baseUrl, '/v1/models');
  const models = await fetchJsonWithTimeout<unknown>(
    modelsUrl,
    { method: 'GET', headers: { Accept: 'application/json' } },
    fetchImpl,
    4_000,
  );
  if (models.ok) {
    return { available: true, latencyMs: Date.now() - started };
  }

  return { available: false, latencyMs: null };
}

async function probeTagsLatency(url: string, fetchImpl: FetchFn): Promise<number | null> {
  const started = Date.now();
  const result = await fetchJsonWithTimeout<OllamaTagsResponse>(
    url,
    { method: 'GET', headers: { Accept: 'application/json' } },
    fetchImpl,
    4_000,
  );
  if (!result.ok) return null;
  return Date.now() - started;
}

function modelListed(tags: OllamaTagsResponse, model: string): boolean {
  const needle = model.trim().toLowerCase();
  if (!needle) return false;
  return (tags.models ?? []).some((row) => {
    const name = row.name?.trim().toLowerCase() ?? '';
    return name === needle || name.startsWith(`${needle}:`);
  });
}

async function loadOllamaModelRow(args: {
  id: string;
  label: string;
  baseUrl: string | null;
  modelName?: string;
  fetchImpl: FetchFn;
}): Promise<DriftLocalAiModelRow> {
  if (!args.baseUrl?.trim()) {
    return {
      id: args.id,
      label: args.label,
      configured: false,
      available: false,
      latencyMs: null,
    };
  }

  const tagsUrl = ollamaTagsUrl(args.baseUrl);
  if (!tagsUrl) {
    return {
      id: args.id,
      label: args.label,
      configured: true,
      available: false,
      latencyMs: null,
    };
  }
  const result = await fetchJsonWithTimeout<OllamaTagsResponse>(
    tagsUrl,
    { method: 'GET', headers: { Accept: 'application/json' } },
    args.fetchImpl,
    4_000,
  );

  if (!result.ok) {
    return {
      id: args.id,
      label: args.label,
      configured: true,
      available: false,
      latencyMs: null,
    };
  }

  const available = args.modelName ? modelListed(result.data, args.modelName) : true;
  const latencyMs = await probeTagsLatency(tagsUrl, args.fetchImpl);

  return {
    id: args.id,
    label: args.label,
    configured: true,
    available,
    latencyMs,
  };
}

async function loadLlamaServerModelRow(args: {
  baseUrl: string | null;
  fetchImpl: FetchFn;
}): Promise<DriftLocalAiModelRow> {
  if (!args.baseUrl?.trim()) {
    return {
      id: 'llama-server',
      label: 'llama-server',
      configured: false,
      available: false,
      latencyMs: null,
    };
  }
  const probe = await probeLlamaCppHealth(args.baseUrl, args.fetchImpl);
  return {
    id: 'llama-server',
    label: 'llama-server',
    configured: true,
    available: probe.available,
    latencyMs: probe.latencyMs,
  };
}

async function loadPipelineQueues(): Promise<{
  summaryQueuePending: number | null;
  embeddingQueuePending: number | null;
  pipelineHealthError: boolean;
}> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return {
      summaryQueuePending: null,
      embeddingQueuePending: null,
      pipelineHealthError: true,
    };
  }
  try {
    const service = getServiceSupabase();
    const { data, error } = await service.rpc('n8n_pipeline_health');
    if (error) {
      return {
        summaryQueuePending: null,
        embeddingQueuePending: null,
        pipelineHealthError: true,
      };
    }
    const health = normalizePipelineHealth(data);
    return {
      summaryQueuePending: health.missingSummaries + health.thinSummaries,
      embeddingQueuePending: health.pendingChunks,
      pipelineHealthError: false,
    };
  } catch {
    return {
      summaryQueuePending: null,
      embeddingQueuePending: null,
      pipelineHealthError: true,
    };
  }
}

export async function loadDriftLocalAiStatus(
  fetchImpl: FetchFn = fetch,
): Promise<DriftLocalAiPayload> {
  const answerLlmConfigured = isAnswerLlmConfigured();
  const ollamaBase = (process.env.ANSWER_LLM_URL ?? process.env.OLLAMA_BASE_URL ?? '').trim() || null;
  const answerModel = process.env.ANSWER_LLM_MODEL?.trim() ?? '';
  const llamaServerBase = process.env.LLAMA_SERVER_INTERNAL_URL?.trim() || null;
  const embedBase = (process.env.EMBED_BACKFILL_URL ?? process.env.EMBED_QUERY_URL ?? '').trim() || null;

  const [ollama, llamaServer, embedCpu, queues] = await Promise.all([
    loadOllamaModelRow({
      id: 'ollama',
      label: 'Ollama',
      baseUrl: ollamaBase,
      modelName: answerModel,
      fetchImpl,
    }),
    loadLlamaServerModelRow({
      baseUrl: llamaServerBase,
      fetchImpl,
    }),
    loadOllamaModelRow({
      id: 'ollama-embed-cpu',
      label: 'ollama-embed-cpu',
      baseUrl: embedBase,
      fetchImpl,
    }),
    loadPipelineQueues(),
  ]);

  if (!ollama.configured && !llamaServer.configured && !embedCpu.configured) {
    return { status: 'not_configured' };
  }

  const anyReachable = [ollama, llamaServer, embedCpu].some((row) => row.configured && row.available);
  if (!anyReachable && [ollama, llamaServer, embedCpu].every((row) => row.configured && !row.available)) {
    return {
      status: 'unavailable',
      message: 'Ingen konfigurerte lokale endepunkter svarte (Ollama /api/tags, llama-server /health).',
    };
  }

  return {
    status: 'ready',
    models: [ollama, llamaServer, embedCpu],
    summaryQueuePending: queues.summaryQueuePending,
    embeddingQueuePending: queues.embeddingQueuePending,
    pipelineHealthError: queues.pipelineHealthError,
    canRescoreInbox: answerLlmConfigured && Boolean(ollamaBase && answerModel),
  };
}
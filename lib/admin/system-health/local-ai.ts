import { isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import { ollamaTagsUrl } from '@/lib/byok/ollama';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import type { SystemHealthLocalAi } from '@/lib/admin/system-health/types';

type OllamaTagsResponse = {
  models?: Array<{ name?: string }>;
};

function resolveConfiguredBaseUrl(): string | null {
  const raw = (process.env.ANSWER_LLM_URL ?? process.env.OLLAMA_BASE_URL ?? '').trim();
  return raw || null;
}

function modelListed(tags: OllamaTagsResponse, model: string): boolean {
  const needle = model.trim().toLowerCase();
  if (!needle) return false;
  return (tags.models ?? []).some((row) => {
    const name = row.name?.trim().toLowerCase() ?? '';
    return name === needle || name.startsWith(`${needle}:`);
  });
}

export async function loadSystemHealthLocalAi(
  fetchImpl: FetchFn = fetch,
): Promise<SystemHealthLocalAi> {
  if (!isAnswerLlmConfigured()) {
    return { status: 'not_configured' };
  }

  const baseUrl = resolveConfiguredBaseUrl();
  const model = process.env.ANSWER_LLM_MODEL?.trim() ?? '';
  const tagsUrl = baseUrl ? ollamaTagsUrl(baseUrl) : null;
  if (!tagsUrl || !model) {
    return { status: 'not_configured' };
  }

  const result = await fetchJsonWithTimeout<OllamaTagsResponse>(
    tagsUrl,
    { method: 'GET', headers: { Accept: 'application/json' } },
    fetchImpl,
  );

  if (!result.ok || !Array.isArray(result.data?.models) || result.data.models.some(row => !row || typeof row.name !== 'string')) {
    return { status: 'unavailable', model };
  }

  const available = modelListed(result.data, model);
  return {
    status: 'ready',
    model,
    modelAvailable: available,
    summary: available
      ? 'Modellen er installert i Ollama'
      : 'Modellen mangler i Ollama (kun /api/tags sjekket)',
  };
}
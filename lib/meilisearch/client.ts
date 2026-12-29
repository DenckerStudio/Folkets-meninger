import {
  getMeilisearchApiKey,
  getMeilisearchHost,
  isMeilisearchConfigured,
  logMissingMeilisearchOnce,
} from '@/lib/meilisearch/config';

export type MeilisearchRequestResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

async function meilisearchFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<MeilisearchRequestResult<T>> {
  if (!isMeilisearchConfigured()) {
    logMissingMeilisearchOnce();
    return { ok: false, status: 503, error: 'Meilisearch er ikke konfigurert' };
  }

  const host = getMeilisearchHost()!;
  const key = getMeilisearchApiKey()!;
  const url = `${host}${path.startsWith('/') ? path : `/${path}`}`;

  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
        ...(init?.headers ?? {}),
      },
    });

    if (res.status === 204) {
      return { ok: true, data: undefined as T };
    }

    const text = await res.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { message: text };
      }
    }

    if (!res.ok) {
      const message =
        parsed && typeof parsed === 'object' && parsed !== null && 'message' in parsed
          ? String((parsed as { message: unknown }).message)
          : `Meilisearch HTTP ${res.status}`;
      return { ok: false, status: res.status, error: message };
    }

    return { ok: true, data: parsed as T };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Meilisearch-forespørsel feilet';
    return { ok: false, status: 503, error: message };
  }
}

export async function meilisearchEnsureIndex(indexUid: string): Promise<MeilisearchRequestResult<unknown>> {
  const created = await meilisearchFetch(`/indexes`, {
    method: 'POST',
    body: JSON.stringify({ uid: indexUid, primaryKey: 'id' }),
  });
  if (created.ok) return created;
  if (created.status === 409) {
    return { ok: true, data: null };
  }
  return created;
}

export async function meilisearchDeleteIndex(
  indexUid: string,
): Promise<MeilisearchRequestResult<unknown>> {
  return meilisearchFetch(`/indexes/${encodeURIComponent(indexUid)}`, {
    method: 'DELETE',
  });
}

export async function meilisearchSwapIndexes(
  indexes: readonly [string, string],
): Promise<MeilisearchRequestResult<{ taskUid?: number }>> {
  return meilisearchFetch('/swap-indexes', {
    method: 'POST',
    body: JSON.stringify([{ indexes: [indexes[0], indexes[1]] }]),
  });
}

export async function meilisearchIndexStats(
  indexUid: string,
): Promise<MeilisearchRequestResult<{ numberOfDocuments?: number }>> {
  return meilisearchFetch(`/indexes/${encodeURIComponent(indexUid)}/stats`, {
    method: 'GET',
  });
}

export async function meilisearchUpdateIndexSettings(
  indexUid: string,
  settings: Record<string, unknown>,
): Promise<MeilisearchRequestResult<unknown>> {
  return meilisearchFetch(`/indexes/${encodeURIComponent(indexUid)}/settings`, {
    method: 'PATCH',
    body: JSON.stringify(settings),
  });
}

export async function meilisearchUpsertDocuments(
  indexUid: string,
  documents: readonly Record<string, unknown>[],
): Promise<MeilisearchRequestResult<{ taskUid?: number }>> {
  if (documents.length === 0) {
    return { ok: true, data: {} };
  }
  return meilisearchFetch(`/indexes/${encodeURIComponent(indexUid)}/documents`, {
    method: 'POST',
    body: JSON.stringify(documents),
  });
}

type MeilisearchTask = {
  uid?: number;
  status?: string;
  error?: { message?: string };
};

export async function meilisearchGetTask(
  taskUid: number,
): Promise<MeilisearchRequestResult<MeilisearchTask>> {
  return meilisearchFetch(`/tasks/${taskUid}`);
}

export async function meilisearchWaitForTask(
  taskUid: number,
  options: { timeoutMs?: number; pollMs?: number } = {},
): Promise<MeilisearchRequestResult<void>> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const pollMs = options.pollMs ?? 400;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const task = await meilisearchGetTask(taskUid);
    if (!task.ok) return { ok: false, status: task.status, error: task.error };
    const status = task.data?.status;
    if (status === 'succeeded') return { ok: true, data: undefined };
    if (status === 'failed') {
      const message =
        task.data?.error?.message ?? `Meilisearch-oppgave ${taskUid} feilet`;
      return { ok: false, status: 500, error: message };
    }
    await new Promise((r) => setTimeout(r, pollMs));
  }
  return { ok: false, status: 504, error: `Tidsavbrudd for Meilisearch-oppgave ${taskUid}` };
}

export type MeilisearchIndexStats = {
  numberOfDocuments?: number;
  isIndexing?: boolean;
  fieldDistribution?: Record<string, number>;
};

export type MeilisearchIndexMeta = {
  uid?: string;
  primaryKey?: string;
  createdAt?: string;
  updatedAt?: string;
};

export async function meilisearchGetIndexStats(
  indexUid: string,
): Promise<MeilisearchRequestResult<MeilisearchIndexStats>> {
  return meilisearchFetch(`/indexes/${encodeURIComponent(indexUid)}/stats`, {
    method: 'GET',
  });
}

export async function meilisearchGetIndex(
  indexUid: string,
): Promise<MeilisearchRequestResult<MeilisearchIndexMeta>> {
  return meilisearchFetch(`/indexes/${encodeURIComponent(indexUid)}`, {
    method: 'GET',
  });
}

export type MeilisearchSearchHit = {
  id?: string;
  _formatted?: Record<string, unknown>;
  [key: string]: unknown;
};

const DEFAULT_HIGHLIGHT_ATTRIBUTES = [
  'title',
  'excerpt',
  'topic',
  'politicianName',
  'short_title',
  'summary',
  'tittel',
  'tema',
  'episode_title',
  'summary_stance',
  'body_text',
];

function baseSearchBody(args: {
  q: string;
  limit: number;
  attributesToHighlight?: string[];
  filter?: string;
}) {
  const body: Record<string, unknown> = {
    q: args.q,
    limit: args.limit,
    showRankingScore: true,
    attributesToHighlight: args.attributesToHighlight ?? DEFAULT_HIGHLIGHT_ATTRIBUTES,
    highlightPreTag: '',
    highlightPostTag: '',
  };
  if (args.filter) body.filter = args.filter;
  return body;
}

export async function meilisearchSearch(
  indexUid: string,
  args: { q: string; limit: number; attributesToHighlight?: string[]; filter?: string },
): Promise<
  MeilisearchRequestResult<{ hits?: MeilisearchSearchHit[]; processingTimeMs?: number }>
> {
  return meilisearchFetch(`/indexes/${encodeURIComponent(indexUid)}/search`, {
    method: 'POST',
    body: JSON.stringify(baseSearchBody(args)),
  });
}

export type MeilisearchMultiSearchResultItem = {
  indexUid?: string;
  hits?: MeilisearchSearchHit[];
  processingTimeMs?: number;
  /** Meilisearch returns an error object when a single query in the batch fails. */
  message?: string;
  code?: string;
};

export async function meilisearchMultiSearch(
  queries: Array<{ indexUid: string; q: string; limit: number }>,
): Promise<
  MeilisearchRequestResult<{
    results?: MeilisearchMultiSearchResultItem[];
    processingTimeMs?: number;
  }>
> {
  if (queries.length === 0) {
    return { ok: true, data: { results: [] } };
  }
  return meilisearchFetch('/multi-search', {
    method: 'POST',
    body: JSON.stringify({
      queries: queries.map((query) => ({
        indexUid: query.indexUid,
        ...baseSearchBody({ q: query.q, limit: query.limit }),
      })),
    }),
  });
}
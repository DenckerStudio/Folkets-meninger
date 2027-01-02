import type { SupabaseClient } from '@supabase/supabase-js';
import { ollamaApiUrl } from '@/lib/byok/ollama';
import type { DecryptedByokCredential } from '@/lib/byok/service';
import { createByokPinnedFetch } from '@/lib/byok/pinned-fetch.server';
import type { ByokOutboundAccess } from '@/lib/byok/url-guard';
import { normalizeChunkText } from '@/lib/chat/chunk-excerpt';
import { fetchCentralQueryEmbedding } from '@/lib/chat/query-embed';

/**
 * Semantic chunk search for overlay chat (supplement to hybrid retrieval).
 *
 * Query vectors come from the central bge-m3 service (`EMBED_QUERY_URL`), same as
 * `search_chunks_hybrid`. Chunks are ranked with `match_issue_document_chunks_v2`
 * against `document_chunks.embedding_v2` (1024-dim). When the embed service is
 * unavailable, returns `null` and the caller keeps lexical / hybrid results.
 *
 * Kept in its own module on purpose: `lib/chat/rag.ts` stays free of the literal
 * "embedding" so the session-bound RAG guard keeps proving the session client never
 * reads the embedding column (egress).
 */

/** Dimensions for optional BYOK nomic query vectors (not stored on document_chunks). */
export const VECTOR_DIMENSIONS = 768;

/** Dimensions of `document_chunks.embedding_v2` (bge-m3, P6). */
export const VECTOR_V2_DIMENSIONS = 1024;

/** Ollama model that produced the stored 768-dim vectors (nomic; legacy backfill only). */
export const OLLAMA_VECTOR_MODEL = 'nomic-embed-text';

/** Minimum / legacy BYOK cap (800 ms). Central {@link fetchCentralQueryEmbedding} keeps its own timeout. */
export const OLLAMA_VECTOR_TIMEOUT_MS = 800;

/** Default BYOK Ollama embed timeout when {@link BYOK_OLLAMA_VECTOR_TIMEOUT_MS} is unset (~3 s). */
export const BYOK_OLLAMA_VECTOR_TIMEOUT_MS_DEFAULT = 3000;

/**
 * BYOK-only embed timeout (separate from `EMBED_QUERY_TIMEOUT_MS` / central bge-m3).
 * Optional adaptive mode adds up to ~50 ms per 40 query chars, capped by max.
 */
export function resolveByokOllamaVectorTimeoutMs(queryLength = 0): number {
  const raw = process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_MS;
  const configured = raw ? Number(raw) : BYOK_OLLAMA_VECTOR_TIMEOUT_MS_DEFAULT;
  const maxMs = Number.isFinite(configured) ? configured : BYOK_OLLAMA_VECTOR_TIMEOUT_MS_DEFAULT;
  const adaptive =
    process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_ADAPTIVE === '1' ||
    process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_ADAPTIVE === 'true';
  if (!adaptive) return maxMs;
  const minRaw = process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_MS_MIN ?? String(OLLAMA_VECTOR_TIMEOUT_MS);
  const minMs = Number(minRaw);
  const floor = Number.isFinite(minMs) ? minMs : OLLAMA_VECTOR_TIMEOUT_MS;
  const extra = Math.min(maxMs - floor, Math.floor(queryLength / 40) * 50);
  return Math.min(maxMs, floor + Math.max(0, extra));
}
const MAX_QUERY_CHARS = 500;
export type QueryVectorizer = (query: string) => Promise<number[] | null>;

export type VectorChunk = {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  similarity: number;
};

export type VectorSearchClient = Pick<SupabaseClient, 'rpc'>;

/** Native Ollama vectorizer endpoint, derived from the stored OpenAI-style base URL. */
export function ollamaVectorUrl(baseUrl: string): string | null {
  return ollamaApiUrl(baseUrl, 'embeddings');
}

/** Read a single vector from either Ollama response shape (`embedding` / `embeddings[0]`). */
export function readVector(payload: unknown): number[] | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as { embedding?: unknown; embeddings?: unknown };
  const raw = Array.isArray(record.embedding)
    ? record.embedding
    : Array.isArray(record.embeddings) && Array.isArray(record.embeddings[0])
      ? (record.embeddings[0] as unknown[])
      : null;
  if (!raw || raw.length === 0) return null;
  const vector = raw.map((value) => (typeof value === 'number' ? value : Number(value)));
  if (vector.some((value) => !Number.isFinite(value))) return null;
  return vector;
}

/**
 * Build a query vectorizer from the user's BYOK credential. Returns `null` unless
 * the credential is an Ollama server with a usable base URL.
 *
 */
export function createOllamaVectorizer(
  credential: Pick<DecryptedByokCredential, 'provider' | 'baseUrl'> | null | undefined,
  options: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    model?: string;
    outbound?: ByokOutboundAccess;
  } = {},
): QueryVectorizer | null {
  if (!credential || credential.provider !== 'ollama') return null;
  const baseUrl = credential.baseUrl ?? '';
  const url = ollamaVectorUrl(baseUrl);
  if (!url) return null;

  const model = options.model?.trim() || OLLAMA_VECTOR_MODEL;
  const outbound = options.outbound ?? { isAdmin: false };
  const pinnedFetch =
    options.fetchImpl ?? createByokPinnedFetch(outbound, baseUrl);

  return async (query: string) => {
    const prompt = (query ?? '').trim().slice(0, MAX_QUERY_CHARS);
    if (!prompt) return null;
    const timeoutMs = options.timeoutMs ?? resolveByokOllamaVectorTimeoutMs(prompt.length);
    try {
      const response = await pinnedFetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ model, prompt }),
        signal: AbortSignal.timeout(timeoutMs),
        cache: 'no-store',
        redirect: 'manual',
      });
      if (response.status >= 300 && response.status < 400) return null;
      if (!response.ok) return null;
      const vector = readVector(await response.json());
      return vector && vector.length === VECTOR_DIMENSIONS ? vector : null;
    } catch {
      return null;
    }
  };
}

export type SearchChunksByVectorOptions = {
  /** Reuse one central bge-m3 vector across several saker in topic retrieval. */
  queryEmbedding?: number[] | null;
};

/**
 * Rank one sak's v2-indexed chunks by cosine similarity to the query vector. Returns
 * `null` when the query cannot be embedded or the RPC is unavailable, so the caller
 * can keep lexical / hybrid results.
 */
export async function searchChunksByVector(
  client: VectorSearchClient,
  issueId: string,
  query: string,
  limit: number,
  options: SearchChunksByVectorOptions = {},
): Promise<VectorChunk[] | null> {
  const id = issueId.trim();
  if (!id) return null;

  const vector =
    options.queryEmbedding !== undefined
      ? options.queryEmbedding
      : await fetchCentralQueryEmbedding(query);
  if (!vector || vector.length !== VECTOR_V2_DIMENSIONS) return null;

  try {
    const { data, error } = await client.rpc('match_issue_document_chunks_v2', {
      p_issue_id: id,
      p_query_embedding: vector,
      p_match_count: Math.max(1, limit),
    });
    if (error || !Array.isArray(data)) return null;

    return data.slice(0, Math.max(1, limit)).flatMap((row) => {
      if (!row || typeof row !== 'object') return [];
      const record = row as Record<string, unknown>;
      if (typeof record.id !== 'string' ||
          !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(record.id) ||
          typeof record.document_id !== 'string' || !record.document_id.trim() ||
          typeof record.chunk_index !== 'number' || !Number.isSafeInteger(record.chunk_index) ||
          record.chunk_index < 0 || typeof record.content !== 'string' ||
          typeof record.similarity !== 'number' || !Number.isFinite(record.similarity)) return [];
      const content = normalizeChunkText(record.content);
      if (!content) return [];
      return [{
        id: record.id,
        documentId: record.document_id,
        chunkIndex: record.chunk_index,
        content,
        similarity: record.similarity,
      }];
    });
  } catch {
    return null;
  }
}
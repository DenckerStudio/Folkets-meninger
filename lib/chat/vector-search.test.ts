import assert from 'node:assert/strict';
import {
  BYOK_OLLAMA_VECTOR_TIMEOUT_MS_DEFAULT,
  OLLAMA_VECTOR_TIMEOUT_MS,
  VECTOR_DIMENSIONS,
  VECTOR_V2_DIMENSIONS,
  createOllamaVectorizer,
  ollamaVectorUrl,
  readVector,
  resolveByokOllamaVectorTimeoutMs,
  searchChunksByVector,
  type VectorSearchClient,
} from './vector-search';
import { mergeChunks } from './rag';

const v2Vector = (length = VECTOR_V2_DIMENSIONS) => Array.from({ length }, (_, i) => i / length);
const legacyVector = (length = VECTOR_DIMENSIONS) => Array.from({ length }, (_, i) => i / length);

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];
const outbound = { isAdmin: false, lookup: publicLookup };

function vectorCredential(baseUrl = 'https://ollama.example.com/v1') {
  return { provider: 'ollama' as const, baseUrl };
}

async function main() {
  // --- ollamaVectorUrl -----------------------------------------------------
  assert.equal(ollamaVectorUrl('http://localhost:11434/v1'), 'http://localhost:11434/api/embeddings');
  assert.equal(ollamaVectorUrl('http://localhost:11434/'), 'http://localhost:11434/api/embeddings');
  assert.equal(ollamaVectorUrl('https://ollama.example.com/api'), 'https://ollama.example.com/api/embeddings');
  assert.equal(ollamaVectorUrl('not a url'), null);
  assert.equal(ollamaVectorUrl('ftp://localhost'), null);

  // --- readVector ----------------------------------------------------------
  assert.deepEqual(readVector({ embedding: [1, 2, 3] }), [1, 2, 3]);
  assert.deepEqual(readVector({ embeddings: [[0.5, 0.25]] }), [0.5, 0.25]);
  assert.deepEqual(readVector({ embedding: ['1', '2'] }), [1, 2]);
  assert.equal(readVector({ embedding: [] }), null);
  assert.equal(readVector({ embedding: [1, 'x'] }), null);
  assert.equal(readVector(null), null);
  assert.equal(readVector({}), null);

  // --- createOllamaVectorizer ----------------------------------------------
  assert.equal(createOllamaVectorizer(null), null);
  assert.equal(createOllamaVectorizer({ provider: 'openai', baseUrl: null }), null);
  assert.equal(createOllamaVectorizer({ provider: 'ollama', baseUrl: null }), null);
  assert.equal(createOllamaVectorizer({ provider: 'ollama', baseUrl: 'nonsense' }), null);

  const embed = legacyVector();
  let captured: { url: string; body: Record<string, unknown> } | null = null;
  const okFetch = (async (url: string, init: { body?: string }) => {
    captured = { url, body: JSON.parse(String(init.body)) };
    return { ok: true, json: async () => ({ embedding: embed }) };
  }) as unknown as typeof fetch;

  assert.equal(OLLAMA_VECTOR_TIMEOUT_MS, 800);
  assert.equal(BYOK_OLLAMA_VECTOR_TIMEOUT_MS_DEFAULT, 3000);
  const prevByok = process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_MS;
  delete process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_MS;
  delete process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_ADAPTIVE;
  assert.equal(resolveByokOllamaVectorTimeoutMs(0), 3000);
  process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_ADAPTIVE = '1';
  assert.ok(resolveByokOllamaVectorTimeoutMs(200) >= 800);
  if (prevByok) process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_MS = prevByok;
  else delete process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_MS;
  delete process.env.BYOK_OLLAMA_VECTOR_TIMEOUT_ADAPTIVE;

  const vectorizer = createOllamaVectorizer(vectorCredential(), {
    fetchImpl: okFetch,
    outbound,
  });
  assert.ok(vectorizer);
  const result = await vectorizer!('hva koster innvandringsloven');
  assert.equal(result?.length, VECTOR_DIMENSIONS);
  assert.equal(captured!.url, 'https://ollama.example.com/api/embeddings');
  assert.equal(captured!.body.model, 'nomic-embed-text');
  assert.equal(captured!.body.prompt, 'hva koster innvandringsloven');

  const wrongDims = createOllamaVectorizer(vectorCredential(), {
    fetchImpl: (async () => ({ ok: true, json: async () => ({ embedding: [1, 2, 3] }) })) as unknown as typeof fetch,
    outbound,
  });
  assert.equal(await wrongDims!('q'), null);

  const notOk = createOllamaVectorizer(vectorCredential(), {
    fetchImpl: (async () => ({ ok: false })) as unknown as typeof fetch,
    outbound,
  });
  assert.equal(await notOk!('q'), null);

  const throws = createOllamaVectorizer(vectorCredential(), {
    fetchImpl: (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch,
    outbound,
  });
  assert.equal(await throws!('q'), null);

  // --- searchChunksByVector ------------------------------------------------
  let rpcArgs: Record<string, unknown> | null = null;
  const rpcClient = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      assert.equal(fn, 'match_issue_document_chunks_v2');
      rpcArgs = args;
      return {
        data: [{ id: '11111111-1111-4111-8111-111111111111', document_id: 'd1', chunk_index: 2, content: '  innhold  ', similarity: 0.87 }],
        error: null,
      };
    },
  } as unknown as VectorSearchClient;

  const hits = await searchChunksByVector(rpcClient, '200365', 'query', 5, {
    queryEmbedding: v2Vector(),
  });
  assert.equal(hits?.length, 1);
  assert.equal(hits![0].id, '11111111-1111-4111-8111-111111111111');
  assert.equal(hits![0].documentId, 'd1');
  assert.equal(hits![0].content, 'innhold');
  assert.equal(rpcArgs!.p_issue_id, '200365');
  assert.equal((rpcArgs!.p_query_embedding as number[]).length, VECTOR_V2_DIMENSIONS);
  assert.equal(rpcArgs!.p_match_count, 5);

  const invalidResult = { rpc: async () => ({ data: [
    { document_id: 'd1', chunk_index: 2, content: 'missing row id', similarity: 0.8 },
    { id: 'no-uuid', document_id: 'd1', chunk_index: 2, content: 'invalid id', similarity: 0.8 },
    { id: '11111111-1111-4111-8111-111111111111', document_id: 'd1', chunk_index: -1, content: 'invalid index', similarity: 0.8 },
    { id: '11111111-1111-4111-8111-111111111111', document_id: 'd1', chunk_index: 1, content: 'bad similarity', similarity: '0.8' },
  ], error: null }) } as unknown as VectorSearchClient;
  assert.deepEqual(await searchChunksByVector(invalidResult, '200365', 'q', 5,
    { queryEmbedding: v2Vector() }), []);

  const rpcError = {
    rpc: async () => ({ data: null, error: { message: 'permission denied' } }),
  } as unknown as VectorSearchClient;
  assert.equal(
    await searchChunksByVector(rpcError, '200365', 'q', 5, { queryEmbedding: v2Vector() }),
    null,
  );

  let called = false;
  const noVectorClient = {
    rpc: async () => {
      called = true;
      return { data: [], error: null };
    },
  } as unknown as VectorSearchClient;
  assert.equal(await searchChunksByVector(noVectorClient, '200365', 'q', 5, { queryEmbedding: null }), null);
  assert.equal(called, false, 'rpc must not run when the query cannot be vectorized');

  assert.equal(
    await searchChunksByVector(rpcClient, '   ', 'q', 5, { queryEmbedding: v2Vector() }),
    null,
  );

  const prevEmbedUrl = process.env.EMBED_QUERY_URL;
  delete process.env.EMBED_QUERY_URL;
  assert.equal(await searchChunksByVector(noVectorClient, '200365', 'uten url', 5), null);
  if (prevEmbedUrl) process.env.EMBED_QUERY_URL = prevEmbedUrl;

  // --- mergeChunks ---------------------------------------------------------
  const a = { documentId: 'd1', chunkIndex: 0, content: 'a', rank: 1 };
  const dup = { documentId: 'd1', chunkIndex: 0, content: 'dup', rank: 2 };
  const c = { documentId: 'd2', chunkIndex: 1, content: 'c', rank: 3 };
  const merged = mergeChunks([a], [dup, c], 5);
  assert.equal(merged.length, 2);
  assert.equal(merged[0], a);
  assert.equal(merged[1], c);
  assert.equal(mergeChunks([a, dup, c], [], 2).length, 2);

  console.log('chat/vector-search.test.ts: ok');
}

void main();
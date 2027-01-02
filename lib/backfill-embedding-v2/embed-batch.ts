import { VECTOR_V2_DIMENSIONS } from './vector-dimensions';
import { buildEmbedApiUrl } from './urls';

export const EMBED_MODEL = 'bge-m3';

export type EmbedRow = { id: string; content: string };

export function validateEmbeddingVector(raw: unknown): number[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as { embeddings?: unknown; embedding?: unknown };
  // One input must map to exactly one vector, with no ambiguous legacy field.
  if (record.embeddings !== undefined && record.embedding !== undefined) return null;
  const candidate: unknown = record.embeddings !== undefined
    ? Array.isArray(record.embeddings) && record.embeddings.length === 1
      ? record.embeddings[0]
      : null
    : record.embedding;
  if (!Array.isArray(candidate) || candidate.length !== VECTOR_V2_DIMENSIONS) return null;
  const vector: number[] = [];
  let squaredNorm = 0;
  for (const v of candidate) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return null;
    // PostgreSQL pgvector stores float32. Reject values that become infinite,
    // or vectors whose cosine norm would overflow/underflow after storage.
    const stored = Math.fround(v);
    if (!Number.isFinite(stored)) return null;
    squaredNorm += stored * stored;
    vector.push(v);
  }
  // Same safe norm bounds as the query-vector parser.
  return squaredNorm >= 1e-30 && squaredNorm <= 1e30 ? vector : null;
}

export function assertUniqueEmbeddingRows(rows: readonly EmbedRow[]): void {
  const ids = rows.map(row => row.id);
  if (ids.some(id => typeof id !== 'string' || !id.trim()) || new Set(ids).size !== ids.length) {
    throw new Error('Embed batch inneholder manglende eller duplikate chunk-ID-er');
  }
}

export function formatVectorForRpc(vector: number[]): string {
  if (!validateEmbeddingVector({ embedding: vector })) {
    throw new Error('Kan ikke lagre ugyldig embedding-vektor');
  }
  return `[${vector.join(',')}]`;
}

export type EmbedBatchResult = {
  vectors: Map<string, number[]>;
  latencyMs: number;
};

export async function fetchEmbedBatch(
  baseUrl: string,
  rows: EmbedRow[],
  options: {
    fetchImpl?: typeof fetch;
    keepAlive?: string;
    probeText?: string | null;
  } = {},
): Promise<EmbedBatchResult> {
  assertUniqueEmbeddingRows(rows);
  const fetchImpl = options.fetchImpl ?? fetch;
  const apiUrl = buildEmbedApiUrl(baseUrl);
  const started = Date.now();

  if (options.probeText) {
    const probeRes = await fetchImpl(apiUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: EMBED_MODEL,
        input: [options.probeText],
        truncate: true,
        keep_alive: options.keepAlive ?? '30m',
      }),
    });
    if (!probeRes.ok) {
      throw new Error(`Probe embed feilet: HTTP ${probeRes.status}`);
    }
    const probeJson = await probeRes.json();
    if (!validateEmbeddingVector(probeJson)) {
      throw new Error('Probe embed returnerte ugyldig vektor');
    }
  }

  const texts = rows.map((r) => r.content);
  const res = await fetchImpl(apiUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: EMBED_MODEL,
      input: texts,
      truncate: true,
      keep_alive: options.keepAlive ?? '30m',
    }),
  });

  if (!res.ok) {
    throw new Error(`Embed batch feilet: HTTP ${res.status}`);
  }

  const payload = await res.json();
  const embeddings = payload && typeof payload === 'object' && !Array.isArray(payload) &&
      !('embedding' in payload)
    ? (payload as { embeddings?: unknown }).embeddings
    : null;
  if (!Array.isArray(embeddings) || embeddings.length !== rows.length) {
    throw new Error('Embed batch returnerte feil antall vektorer');
  }

  const vectors = new Map<string, number[]>();
  for (let i = 0; i < rows.length; i += 1) {
    const vec = validateEmbeddingVector({ embeddings: [embeddings[i]] });
    if (!vec) {
      const raw = embeddings[i];
      const dim = Array.isArray(raw) ? raw.length : 0;
      throw new Error(
        `Ugyldig vektor for chunk ${rows[i].id}: forventet ${VECTOR_V2_DIMENSIONS} dim, fikk ${dim}`,
      );
    }
    vectors.set(rows[i].id, vec);
  }

  return { vectors, latencyMs: Date.now() - started };
}

export function buildSaveRows(
  rows: EmbedRow[],
  vectors: Map<string, number[]>,
): { id: string; embedding: string }[] {
  assertUniqueEmbeddingRows(rows);
  if (vectors.size !== rows.length) {
    throw new Error('Embed batch har feil antall chunk-ID-er ved lagring');
  }
  const out: { id: string; embedding: string }[] = [];
  for (const row of rows) {
    const vector = vectors.get(row.id);
    if (!vector) {
      throw new Error(`Mangler embedding for ${row.id}`);
    }
    out.push({ id: row.id, embedding: formatVectorForRpc(vector) });
  }
  return out;
}

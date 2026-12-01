/** Ollama base URL for fm-web ingest embedding batches (v2). */
export function resolveIngestEmbedUrl(): string | null {
  const backfill = process.env.EMBED_BACKFILL_URL?.trim();
  if (backfill) return backfill;
  const query = process.env.EMBED_QUERY_URL?.trim();
  if (query) return query;
  return null;
}

export function isEmbeddingV2IngestConfigured(): boolean {
  return resolveIngestEmbedUrl() !== null;
}
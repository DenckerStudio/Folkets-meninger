import { enqueueEmbeddingV2Ingest } from '@/lib/embedding-v2/ingest-queue-core';

/**
 * Fire-and-forget fast-lane nudge for document_chunks.embedding_v2 (bge-m3, 1024).
 * Krever EMBED_BACKFILL_URL eller EMBED_QUERY_URL i fm-web.
 */
export function triggerEmbeddingV2Queue(stortingetIssueId?: string): void {
  enqueueEmbeddingV2Ingest(stortingetIssueId);
}
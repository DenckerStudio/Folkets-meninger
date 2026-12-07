-- RUN OUTSIDE A TRANSACTION (CONCURRENTLY). Apply after 20261207150000.
-- ANN for Stortinget issue chunks (topic-around / Utforsk); hearing chunks keep 20261022109200.
--
-- Before apply (see EMBEDDING_V2_QUEUE_APPLY.md / 20261207140100):
--   SET lock_timeout = '30s';
--   SET statement_timeout = 0;
--   SET maintenance_work_mem = '1GB';
--   SET max_parallel_maintenance_workers = 0;

CREATE INDEX CONCURRENTLY IF NOT EXISTS document_chunks_embedding_v2_issue_hnsw_idx
  ON public.document_chunks
  USING hnsw (embedding_v2 vector_cosine_ops)
  WITH (m = 16, ef_construction = 64)
  WHERE embedding_v2 IS NOT NULL
    AND embedding_v2_status = 'ready'
    AND hearing_document_id IS NULL;
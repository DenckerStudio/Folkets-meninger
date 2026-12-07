-- RUN OUTSIDE A TRANSACTION (CONCURRENTLY). Apply after 20261207190000.
-- Smaller GIN for issue-chunk FTS (topic-around / Utforsk); hearing chunks keep document_chunks_tsv_gin_idx.
--
-- Before apply (see EMBEDDING_V2_QUEUE_APPLY.md / 20261207140100):
--   SET lock_timeout = '30s';
--   SET statement_timeout = 0;
--   SET maintenance_work_mem = '1GB';
--   SET max_parallel_maintenance_workers = 0;

CREATE INDEX CONCURRENTLY IF NOT EXISTS document_chunks_issue_tsv_gin_idx
  ON public.document_chunks
  USING gin (tsv)
  WHERE hearing_document_id IS NULL;
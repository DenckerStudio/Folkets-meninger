-- RUN OUTSIDE A TRANSACTION (CONCURRENTLY). Apply after 20261207140000.
-- Supports fresh-priority claim: pending v2 rows by created_at (48h cutoff scans).
--
-- Before apply (same GUCs as 26110000 — see EMBEDDING_V2_QUEUE_APPLY.md):
--   SET lock_timeout = '30s';
--   SET statement_timeout = 0;
--   SET maintenance_work_mem = '1GB';
--   SET max_parallel_maintenance_workers = 0;

CREATE INDEX CONCURRENTLY IF NOT EXISTS document_chunks_v2_pending_fresh_idx
  ON public.document_chunks (created_at DESC, id)
  WHERE embedding_v2 IS NULL
    AND embedding_v2_status = 'pending'
    AND coalesce(btrim(content), '') <> '';
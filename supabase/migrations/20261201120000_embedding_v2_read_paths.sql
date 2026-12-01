-- v2-only embedding gates for pipelines and overlay-chat semantic chunk search.
-- Legacy nomic (768-dim) vectors are no longer treated as usable for read/gate logic.

BEGIN;

-- ---------------------------------------------------------------------------
-- Shared predicate: chunk counts as embedded for pipelines / body cleanup
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fm_chunk_has_usable_embedding(
  p_embedding_v2 public.vector,
  p_embedding_v2_status text,
  p_embedding public.vector,
  p_embedding_status text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT p_embedding_v2 IS NOT NULL
    AND p_embedding_v2_status = 'ready';
$$;

-- ---------------------------------------------------------------------------
-- Issue-scoped semantic search on embedding_v2 (bge-m3 / 1024-dim)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.match_issue_document_chunks_v2(
  p_issue_id text,
  p_query_embedding vector(1024),
  p_match_count int DEFAULT 8
)
RETURNS TABLE (
  id uuid,
  document_id text,
  chunk_index int,
  content text,
  similarity float
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT
    dc.id,
    dc.document_id,
    dc.chunk_index,
    dc.content,
    (1 - (dc.embedding_v2 <=> p_query_embedding))::float AS similarity
  FROM public.document_chunks dc
  WHERE dc.issue_id = p_issue_id
    AND dc.embedding_v2 IS NOT NULL
    AND dc.embedding_v2_status = 'ready'
  ORDER BY dc.embedding_v2 <=> p_query_embedding
  LIMIT GREATEST(coalesce(p_match_count, 8), 1);
$$;

REVOKE ALL ON FUNCTION public.fm_chunk_has_usable_embedding(public.vector, text, public.vector, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.match_issue_document_chunks_v2(text, vector, int)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.fm_chunk_has_usable_embedding(public.vector, text, public.vector, text)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.match_issue_document_chunks_v2(text, vector, int)
  TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;